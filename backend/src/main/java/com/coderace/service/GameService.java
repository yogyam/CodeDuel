package com.coderace.service;

import com.coderace.dto.GameStateUpdate;
import com.coderace.model.GameRoom;
import com.coderace.model.Problem;
import com.coderace.model.User;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Service for managing game rooms and game logic
 * Uses in-memory ConcurrentHashMap for storing active rooms (no database for
 * MVP)
 */
@Service
@Slf4j
public class GameService {

    // Rooms older than this are treated as abandoned and removed
    private static final Duration ROOM_MAX_AGE = Duration.ofHours(6);

    // Generated problems that no game used within this time are dropped
    private static final Duration UNUSED_PROBLEM_MAX_AGE = Duration.ofHours(1);

    // In-memory storage for active game rooms
    private final ConcurrentHashMap<String, GameRoom> activeRooms = new ConcurrentHashMap<>();

    // In-memory cache for generated problems (used in two-step generation)
    private final ConcurrentHashMap<String, Problem> generatedProblems = new ConcurrentHashMap<>();

    private final SimpMessagingTemplate messagingTemplate;
    private final CodeExecutionService codeExecutionService;
    private final SubmissionService submissionService;
    private final com.coderace.repository.UserRepository userRepository;
    private final com.coderace.repository.TestCaseRepository testCaseRepository;
    private final ProblemGenerationService problemGenerationService;

    public GameService(SimpMessagingTemplate messagingTemplate,
            CodeExecutionService codeExecutionService,
            SubmissionService submissionService,
            com.coderace.repository.UserRepository userRepository,
            com.coderace.repository.TestCaseRepository testCaseRepository,
            ProblemGenerationService problemGenerationService) {
        this.messagingTemplate = messagingTemplate;
        this.codeExecutionService = codeExecutionService;
        this.submissionService = submissionService;
        this.userRepository = userRepository;
        this.testCaseRepository = testCaseRepository;
        this.problemGenerationService = problemGenerationService;
    }

    /**
     * Cache a generated problem for later retrieval
     * Used in two-step generation flow
     * 
     * @param problem Problem to cache
     */
    public void cacheGeneratedProblem(Problem problem) {
        generatedProblems.put(problem.getProblemId(), problem);
        log.info("Cached generated problem {}", problem.getProblemId());
    }

    /**
     * Retrieve a cached generated problem
     * 
     * @param problemId Problem ID
     * @return Problem or null if not found
     */
    public Problem getCachedProblem(String problemId) {
        return generatedProblems.get(problemId);
    }

    /**
     * Remove a cached problem (cleanup after use)
     * Prevents memory leak by clearing problems that have been used
     * 
     * @param problemId Problem ID to remove
     */
    public void removeCachedProblem(String problemId) {
        Problem removed = generatedProblems.remove(problemId);
        if (removed != null) {
            log.info("Removed cached problem {} from cache", problemId);
        }
    }

    /**
     * Creates a new game room with a unique ID
     * 
     * @param hostHandle   Handle of the host
     * @param hostUsername Authenticated username of the host
     * @return The unique room ID
     */
    public String createRoom(String hostHandle, String hostUsername) {
        String roomId;
        GameRoom room;

        // Room IDs are short, so retry until the new room does not replace a live one
        do {
            roomId = generateRoomId();
            room = new GameRoom(roomId);
            room.setHostUsername(hostUsername);
        } while (activeRooms.putIfAbsent(roomId, room) != null);

        log.info("Created room {} for host {} (username: {})", roomId, hostHandle, hostUsername);

        return roomId;
    }

    /**
     * Adds a user to an existing room
     * 
     * @param roomId    The room to join
     * @param handle    User handle
     * @param sessionId WebSocket session ID
     * @param username  Authenticated username from JWT
     * @return The created User object, or null if room doesn't exist
     */
    public User addUserToRoom(String roomId, String handle, String sessionId, String username) {
        GameRoom room = activeRooms.get(roomId);

        if (room == null) {
            log.error("Room {} not found", roomId);
            return null;
        }

        // Use username as identifier
        String userIdentifier = (username != null) ? username : handle;

        // Check if this username matches the original host
        boolean isHost = userIdentifier.equals(room.getHostUsername());

        // Check if user already exists in room (by username) - handles
        // reconnection/refresh
        User existingUser = room.getUserList().stream()
                .filter(u -> u.getUsername().equals(userIdentifier))
                .findFirst()
                .orElse(null);

        User user;
        if (existingUser != null) {
            // User is reconnecting (e.g., after page refresh)
            // Remove the old session entry
            room.removeUser(existingUser.getSessionId());

            // Update the sessionId but preserve status and other properties
            existingUser.setSessionId(sessionId);
            user = existingUser;

            log.info("User {} reconnected to room {} (preserved status: {}, username: {})",
                    handle, roomId, user.getStatus(), userIdentifier);
        } else {
            // New user joining the room
            user = new User(handle, sessionId, isHost, userIdentifier);
            log.info("New user {} joined room {} (host: {}, username: {})",
                    handle, roomId, isHost, userIdentifier);
        }

        room.addUser(user);
        return user;
    }

    /**
     * Starts the game by fetching a problem and updating room state
     * Only the host can start the game
     * 
     * @param roomId    The room ID
     * @param sessionId Session ID of the user requesting to start
     * @param filter    Problem filter with difficulty range and tags
     * @return true if game started successfully
     */
    public boolean startGame(String roomId, String sessionId, com.coderace.dto.ProblemFilter filter) {
        GameRoom room = activeRooms.get(roomId);

        if (room == null) {
            log.error("Room {} not found", roomId);
            return false;
        }

        // Verify the user is the host by username
        User user = room.getUsers().get(sessionId);
        if (user == null || !user.getUsername().equals(room.getHostUsername())) {
            log.error("User {} is not the host of room {}", sessionId, roomId);
            return false;
        }

        // Verify room is in WAITING state
        if (room.getState() != GameRoom.GameState.WAITING) {
            log.error("Room {} is not in WAITING state", roomId);
            return false;
        }

        // Generate problem using OpenAI
        Problem problem;
        try {
            problem = problemGenerationService.generateProblem(filter, roomId);
        } catch (Exception e) {
            log.error("Failed to generate problem for room {} with filters: {}", roomId, filter, e);
            return false;
        }

        // Update room state
        room.setCurrentProblem(problem);
        room.setState(GameRoom.GameState.STARTED);
        room.setGameStartTime(Instant.now());

        // Update all users' status to SOLVING
        room.getUserList().forEach(u -> u.setStatus(User.UserStatus.SOLVING));

        log.info("Game started in room {} with generated problem {} (filters: {})",
                roomId, problem.getProblemId(), filter);
        return true;
    }

    /**
     * Starts the game using a pre-generated problem
     * Only the host can start the game
     * Part of two-step generation flow
     * 
     * @param roomId    The room ID
     * @param sessionId Session ID of the user requesting to start
     * @param problem   Pre-generated problem to use
     * @return true if game started successfully
     */
    public boolean startGame(String roomId, String sessionId, Problem problem) {
        GameRoom room = activeRooms.get(roomId);

        if (room == null) {
            log.error("Room {} not found", roomId);
            return false;
        }

        // Verify the user is the host by username
        User user = room.getUsers().get(sessionId);
        if (user == null || !user.getUsername().equals(room.getHostUsername())) {
            log.error("User {} is not the host of room {}", sessionId, roomId);
            return false;
        }

        // Verify room is in WAITING state
        if (room.getState() != GameRoom.GameState.WAITING) {
            log.error("Room {} is not in WAITING state", roomId);
            return false;
        }

        // Use the provided problem
        room.setCurrentProblem(problem);
        room.setState(GameRoom.GameState.STARTED);
        room.setGameStartTime(Instant.now());

        // Update all users' status to SOLVING
        room.getUserList().forEach(u -> u.setStatus(User.UserStatus.SOLVING));

        log.info("Game started in room {} with pre-generated problem {}",
                roomId, problem.getProblemId());
        return true;
    }

    /**
     * Gets a room by ID
     * 
     * @param roomId The room ID
     * @return The GameRoom or null if not found
     */
    public GameRoom getRoom(String roomId) {
        return activeRooms.get(roomId);
    }

    /**
     * Removes a user from a room (called on disconnect)
     * Only removes users in WAITING state - preserves users during active games for
     * reconnection
     * 
     * @param roomId    The room ID
     * @param sessionId The session ID of the user
     */
    public void removeUserFromRoom(String roomId, String sessionId) {
        GameRoom room = activeRooms.get(roomId);

        if (room == null) {
            return;
        }

        // If game is active (STARTED), don't remove the user - allow them to reconnect
        // Only remove users during WAITING or FINISHED state
        if (room.getState() == GameRoom.GameState.STARTED) {
            log.info("User {} disconnected from active game in room {} - keeping in room for reconnection",
                    sessionId, roomId);
            return;
        }

        room.removeUser(sessionId);
        log.info("Removed user {} from room {} (state: {})", sessionId, roomId, room.getState());

        // Clean up empty rooms
        if (room.isEmpty()) {
            activeRooms.remove(roomId);
            log.info("Removed empty room {}", roomId);
        }
    }

    /**
     * DEPRECATED: Disabled in favor of in-browser IDE system
     * Old polling system that checked external API for solutions
     */

    // /**
    // * Checks a specific room for winners
    // * Synchronized on the room object to prevent race conditions
    // *
    // * @param room The room to check
    // */
    // private void checkRoomForWinner(GameRoom room) {
    // // Disabled - using in-browser IDE with Piston API instead
    // }

    /**
     * Handles code submission from a user in a game room
     * Executes code against test cases and updates game state
     * 
     * @param roomId    Room ID
     * @param sessionId User's session ID
     * @param username  Authenticated username
     * @param code      Submitted code
     * @param language  Programming language
     * @return Submission verdict
     */
    public com.coderace.dto.SubmissionVerdict handleCodeSubmission(
            String roomId, String sessionId, String username, String code, String language) {

        GameRoom room = activeRooms.get(roomId);
        if (room == null) {
            throw new IllegalArgumentException("Room not found: " + roomId);
        }

        if (room.getState() != GameRoom.GameState.STARTED) {
            throw new IllegalStateException("Game not started");
        }

        // Find the user
        User user = room.getUserList().stream()
                .filter(u -> u.getSessionId().equals(sessionId))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("User not in room"));

        String problemId = room.getCurrentProblem().getProblemId();

        // Get test cases for this problem
        java.util.List<com.coderace.model.TestCase> testCases = testCaseRepository.findByProblemId(problemId);

        // For MVP: If no test cases, create a dummy one (temporary until LLM generation
        // works)
        if (testCases.isEmpty()) {
            log.warn("No test cases found for problem {}. Using dummy test case.", problemId);
            com.coderace.model.TestCase dummy = new com.coderace.model.TestCase();
            dummy.setProblemId(problemId);
            dummy.setInput("1");
            dummy.setExpectedOutput("1");
            dummy.setType("DUMMY");
            dummy.setIsHidden(false);
            testCases = java.util.List.of(dummy);
        }

        log.info("Executing code for user {} in room {}. Testing against {} test cases",
                user.getUsername(), roomId, testCases.size());

        // Execute code against test cases
        com.coderace.dto.SubmissionVerdict verdict = codeExecutionService.verifySubmission(code, language, testCases);

        // Find the authenticated user entity for saving submission
        com.coderace.entity.User userEntity = userRepository
                .findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found in database: " + username));

        // Save submission
        submissionService.saveSubmission(userEntity, roomId, problemId, code, language, verdict);

        // Check if user won
        if (verdict.isAccepted()) {
            synchronized (room) {
                if (room.getState() == GameRoom.GameState.STARTED) {
                    user.setStatus(User.UserStatus.WON);
                    room.setWinnerId(sessionId);
                    room.setState(GameRoom.GameState.FINISHED);

                    log.info("User {} won in room {}!", user.getUsername(), roomId);
                }
            }
        }

        return verdict;
    }

    /**
     * Removes rooms and generated problems that were left behind.
     * A room normally closes when its last player disconnects, but players stay in
     * a started game so they can reconnect, so a game everyone walked away from
     * would otherwise stay in memory for good.
     */
    @Scheduled(fixedRate = 3600000) // Every hour
    public void removeStaleRoomsAndProblems() {
        Instant roomCutoff = Instant.now().minus(ROOM_MAX_AGE);
        int roomsBefore = activeRooms.size();
        activeRooms.values().removeIf(room -> room.getCreatedAt() != null
                && room.getCreatedAt().isBefore(roomCutoff));

        LocalDateTime problemCutoff = LocalDateTime.now().minus(UNUSED_PROBLEM_MAX_AGE);
        int problemsBefore = generatedProblems.size();
        generatedProblems.values().removeIf(problem -> problem.getGeneratedAt() != null
                && problem.getGeneratedAt().isBefore(problemCutoff));

        int roomsRemoved = roomsBefore - activeRooms.size();
        int problemsRemoved = problemsBefore - generatedProblems.size();
        if (roomsRemoved > 0 || problemsRemoved > 0) {
            log.info("Cleanup removed {} stale rooms and {} unused problems", roomsRemoved, problemsRemoved);
        }
    }

    /**
     * Generates a 6-character room ID
     */
    private String generateRoomId() {
        return UUID.randomUUID().toString().substring(0, 6).toUpperCase();
    }

    /**
     * Gets the count of active rooms (for monitoring)
     */
    public int getActiveRoomCount() {
        return activeRooms.size();
    }
}
