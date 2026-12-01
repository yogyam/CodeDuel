import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import DOMPurify from 'dompurify';
import { useAuth } from '../contexts/AuthContext';
import webSocketService from '../services/WebSocketService';
import apiService from '../services/apiService';
import { withColors, initialOf, parseTestProgress } from '../utils/players';
import Navbar from './Navbar';
import GameFilters from './GameFilters';
import ProblemTitleSelector from './ProblemTitleSelector';
import CodeEditor from './CodeEditor';
import TestPips from './TestPips';
import './GameRoom.css';

const STATUS_LABELS = {
  WAITING: 'In the lobby',
  SOLVING: 'Solving',
  WON: 'Won'
};

/**
 * Game Room Component
 * Lobby, live race and result for one room. State arrives over the room's WebSocket topic.
 */
function GameRoom() {
  const { roomId } = useParams(); // Get roomId from URL
  const navigate = useNavigate();
  const { user } = useAuth();
  const handle = user?.username || 'anonymous';
  const [gameState, setGameState] = useState({
    state: 'WAITING',
    users: [],
    problem: null,
    winnerId: null,
    message: ''
  });
  const [gameFilters, setGameFilters] = useState({
    category: 'DYNAMIC_PROGRAMMING',
    difficulty: 'MEDIUM',
    subtype: ''
  });

  // Two-step generation states
  const [generationStep, setGenerationStep] = useState('WAITING'); // WAITING | GENERATING_TITLES | SELECTING_TITLE | GENERATING_PROBLEM
  const [titleOptions, setTitleOptions] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStatus, setGenerationStatus] = useState('');
  const [generationError, setGenerationError] = useState('');

  const [connected, setConnected] = useState(false);
  const [roomMissing, setRoomMissing] = useState(false);
  const [copied, setCopied] = useState(false);

  const players = useMemo(() => withColors(gameState.users), [gameState.users]);

  // Derive isHost from gameState instead of separate state
  const isHost = useMemo(() => {
    const currentUser = gameState.users?.find(u => u.username === user?.username);
    return currentUser?.host || false;
  }, [gameState.users, user?.username]);

  // A room only lives while someone is in it, so a stale link can point at nothing
  useEffect(() => {
    let cancelled = false;
    apiService.getRoomInfo(roomId).catch((error) => {
      if (!cancelled && error.response?.status === 404) {
        setRoomMissing(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [roomId]);

  // Initialize WebSocket connection
  useEffect(() => {
    webSocketService.connect(() => {
      setConnected(true);

      // Subscribe to room updates
      webSocketService.subscribe(`/topic/room/${roomId}`, (update) => {
        // Check if this is a generation status message
        if (update.type === 'GENERATION_STATUS') {
          setGenerationStatus(update.status);
          setIsGenerating(true);
        } else {
          // Normal game state update
          setGameState(update);
          // If problem is now loaded, stop generating
          if (update.problem) {
            setIsGenerating(false);
            setGenerationStatus('');
            setGenerationStep('WAITING'); // Reset for next game
          }
        }
      });

      // Join the room
      webSocketService.send(`/app/game/${roomId}/join`, {
        roomId: roomId,
        handle: handle
      });
    });

    // Cleanup on unmount
    return () => {
      // Only unsubscribe if we're connected, otherwise the subscription might not exist
      if (webSocketService.isConnected()) {
        webSocketService.unsubscribe(`/topic/room/${roomId}`);
      }
      webSocketService.disconnect();
    };
  }, [roomId, handle]);

  /**
   * Step 1: Generate title options (host only)
   */
  const handleGenerateTitles = async () => {
    if (!isHost) return;

    // Idempotency check - prevent double-clicking
    if (isGenerating || generationStep !== 'WAITING') {
      return;
    }

    setGenerationStep('GENERATING_TITLES');
    setIsGenerating(true);
    setGenerationError('');
    setGenerationStatus('Writing three problem ideas…');

    try {
      const data = await apiService.generateTitles(gameFilters);
      setTitleOptions(data.options);
      setGenerationStep('SELECTING_TITLE');
    } catch (error) {
      console.error('Error generating titles:', error);
      setGenerationError(
        error.code === 'ECONNABORTED'
          ? 'The problem generator took too long to answer. Try again.'
          : 'The problem ideas couldn\'t be generated. Try again.'
      );
      setGenerationStep('WAITING');
    } finally {
      setIsGenerating(false);
      setGenerationStatus('');
    }
  };

  /**
   * Step 2: Host selects a title, the full problem is generated, and the round starts
   */
  const handleTitleSelect = async (title) => {
    if (!isHost) return;

    // Idempotency check - prevent double-clicking
    if (isGenerating || generationStep !== 'SELECTING_TITLE') {
      return;
    }

    setGenerationStep('GENERATING_PROBLEM');
    setIsGenerating(true);
    setGenerationError('');
    setGenerationStatus(`Writing “${title.title}” and its tests. This can take up to a minute.`);

    try {
      const problem = await apiService.generateProblemFromTitle(gameFilters, title);

      // Validate problem was returned
      if (!problem || !problem.problemId) {
        throw new Error('Invalid problem response');
      }

      // Start the game with the generated problem via WebSocket.
      // The room's next state update clears the generating flag.
      webSocketService.send(`/app/game/${roomId}/start`, {
        problemId: problem.problemId
      });
    } catch (error) {
      console.error('Error generating problem:', error);
      setGenerationError(
        error.code === 'ECONNABORTED'
          ? 'The problem generator took too long to answer. Pick an option to try again.'
          : 'That problem couldn\'t be generated. Pick an option to try again.'
      );
      setGenerationStatus('');
      setIsGenerating(false);
      setGenerationStep('SELECTING_TITLE'); // Allow retry
    }
  };

  const handleCodeSubmit = async (code, language) => {
    if (!gameState?.problem?.problemId) {
      return;
    }

    webSocketService.send(`/app/game/${roomId}/submit`, {
      code,
      language,
      problemId: gameState.problem.problemId
    });
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Could not copy room code:', error);
    }
  };

  const leaveRoom = () => navigate('/dashboard');

  /**
   * One row per player: coloured tile, name and what they are doing
   */
  const renderPlayer = (player, statusLabel) => (
    <li key={player.username} className="player" style={{ '--player': player.color }}>
      <span className="player-tile">{initialOf(player.username)}</span>
      <span className="player-name">
        {player.username}
        {player.username === user?.username && <span className="player-you"> (you)</span>}
      </span>
      {player.host && <span className="tag">Host</span>}
      <span className={`player-status ${player.status === 'WON' ? 'player-status-won' : ''}`}>
        {statusLabel || STATUS_LABELS[player.status] || player.status}
      </span>
    </li>
  );

  /**
   * Renders the waiting lobby
   */
  const renderWaitingLobby = () => {
    const playerCount = players.length;
    const host = players.find(p => p.host);

    let heading = 'Waiting for a challenger';
    if (playerCount >= 2) {
      heading = isHost
        ? 'Everyone\'s here. Pick the problem.'
        : `Waiting for ${host?.username || 'the host'} to pick a problem`;
    }

    return (
      <main className="wrap lobby">
        <h1 className="display lobby-title">{heading}</h1>

        <div className="lobby-grid">
          <div className="lobby-side">
            <section className="panel lobby-code" aria-labelledby="code-title">
              <h2 id="code-title" className="lobby-label">Room code</h2>
              <div className="lobby-code-row">
                <span className="room-code">{roomId}</span>
                <button type="button" className="btn btn-ghost" onClick={handleCopyCode}>
                  {copied ? 'Copied' : 'Copy code'}
                </button>
              </div>
              <p className="hint">Send this to your opponent. They enter it under Join a room.</p>
            </section>

            <section className="panel lobby-players" aria-labelledby="players-title">
              <h2 id="players-title" className="lobby-label">
                Players ({playerCount})
              </h2>
              <ul className="players">
                {players.map(player => renderPlayer(player))}
                {playerCount < 2 && (
                  <li className="player player-empty">
                    <span className="player-tile player-tile-empty" />
                    <span className="player-name">Open seat</span>
                  </li>
                )}
              </ul>
            </section>
          </div>

          <section className="panel lobby-setup" aria-live="polite">
            {renderSetup(playerCount)}
          </section>
        </div>
      </main>
    );
  };

  /**
   * The right-hand side of the lobby: problem setup for the host, a status line for everyone else
   */
  const renderSetup = (playerCount) => {
    if (isGenerating) {
      return (
        <div className="setup-progress" role="status">
          <span className="spinner" />
          <p>{generationStatus || 'Writing the problem…'}</p>
        </div>
      );
    }

    if (!isHost) {
      return (
        <>
          <h2 className="setup-title">The host sets up the problem</h2>
          <p className="setup-sub">
            The round starts for everyone at the same moment, as soon as the host picks one.
          </p>
        </>
      );
    }

    if (generationStep === 'SELECTING_TITLE') {
      return (
        <>
          <h2 className="setup-title">Pick a problem</h2>
          <p className="setup-sub">The round starts as soon as the one you pick is ready.</p>
          {generationError && (
            <div className="notice notice-error" role="alert">{generationError}</div>
          )}
          <ProblemTitleSelector titleOptions={titleOptions} onSelect={handleTitleSelect} />
          <button
            type="button"
            className="btn btn-quiet setup-back"
            onClick={() => {
              setGenerationError('');
              setGenerationStep('WAITING');
            }}
          >
            Change topic or difficulty
          </button>
        </>
      );
    }

    return (
      <>
        <h2 className="setup-title">Problem setup</h2>
        <GameFilters onFiltersChange={setGameFilters} initialFilters={gameFilters} />
        {generationError && (
          <div className="notice notice-error" role="alert">{generationError}</div>
        )}
        <div className="setup-action">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleGenerateTitles}
            disabled={playerCount < 2}
          >
            Generate problem options
          </button>
          {playerCount < 2 && (
            <span className="hint setup-hint">You can generate once a second player joins.</span>
          )}
        </div>
      </>
    );
  };

  /**
   * Renders the active game
   */
  const renderActiveGame = () => {
    const problem = gameState.problem;

    return (
      <main className="race">
        <ul className="race-bar" aria-label="Players">
          {players.map(player => renderPlayer(player))}
        </ul>

        <div className="arena">
          <section className="panel statement" aria-labelledby="problem-title">
            <header className="statement-head">
              <h1 id="problem-title" className="display statement-title">{problem?.name}</h1>
              <div className="statement-meta">
                {problem?.rating != null && <span className="tag">Rating {problem.rating}</span>}
                {problem?.tags?.map((tag, index) => (
                  <span key={index} className="tag">{tag}</span>
                ))}
              </div>
            </header>

            {problem?.description ? (
              <div
                className="problem-content statement-body"
                style={{ whiteSpace: 'pre-wrap' }}
                dangerouslySetInnerHTML={{
                  __html: DOMPurify.sanitize(
                    problem.description.replace(/\\n/g, '\n')
                  )
                }}
              />
            ) : (
              <p className="statement-body statement-missing">
                The statement for this problem didn't load. Leave the room and start a new round.
              </p>
            )}
          </section>

          <section className="workbench" aria-label="Your solution">
            <CodeEditor
              onSubmit={handleCodeSubmit}
              disabled={false}
              skeletonCode={problem?.skeletonCode}
            />
            {renderVerdict()}
          </section>
        </div>
      </main>
    );
  };

  /**
   * The room's latest message. Judged submissions arrive as "Tests passed: 8/12",
   * which we draw as one square per test.
   */
  const renderVerdict = () => {
    const message = gameState.message;
    if (!message) return null;

    const progress = parseTestProgress(message);
    if (progress) {
      return (
        <div className="panel verdict" role="status">
          <div>
            <p className="verdict-title">
              {progress.passed} of {progress.total} tests passed
            </p>
            <p className="verdict-sub">Latest submission in this room</p>
          </div>
          <TestPips passed={progress.passed} total={progress.total} />
        </div>
      );
    }

    const isError = /error/i.test(message);
    return (
      <div className={`notice ${isError ? 'notice-error' : 'notice-info'}`} role="status">
        {message}
      </div>
    );
  };

  /**
   * Renders the finished game
   */
  const renderFinishedGame = () => {
    const winner =
      players.find(p => p.sessionId === gameState.winnerId) ||
      players.find(p => p.status === 'WON');
    const iWon = winner && winner.username === user?.username;

    return (
      <main className="wrap finish">
        <section className="result" style={{ '--player': winner?.color || 'var(--ink)' }}>
          <p className="result-kicker">Round over</p>
          <h1 className="display result-title">
            {winner
              ? (iWon ? 'You won the round' : `${winner.username} won the round`)
              : 'The round is over'}
          </h1>
          {gameState.problem?.name && (
            <p className="result-problem">Problem: {gameState.problem.name}</p>
          )}
        </section>

        <section className="panel standings" aria-labelledby="standings-title">
          <h2 id="standings-title" className="lobby-label">Final standings</h2>
          <ul className="players">
            {[...players]
              .sort((a, b) => (b.status === 'WON') - (a.status === 'WON'))
              .map(player => renderPlayer(
                player,
                player.status === 'WON' ? 'Solved it first' : 'Still solving'
              ))}
          </ul>
        </section>

        <button type="button" className="btn btn-primary" onClick={leaveRoom}>
          Back to dashboard
        </button>
      </main>
    );
  };

  const renderBody = () => {
    if (roomMissing) {
      return (
        <main className="wrap room-missing">
          <h1 className="display lobby-title">This room has closed</h1>
          <p className="setup-sub">
            Rooms close when everyone leaves. Open a new one from the dashboard, or check the
            code with whoever sent it.
          </p>
          <button type="button" className="btn btn-primary" onClick={leaveRoom}>
            Back to dashboard
          </button>
        </main>
      );
    }

    if (!connected) {
      return (
        <main className="wrap room-connecting" role="status">
          <span className="spinner" />
          Connecting to room {roomId}…
        </main>
      );
    }

    if (gameState.state === 'STARTED') return renderActiveGame();
    if (gameState.state === 'FINISHED') return renderFinishedGame();
    return renderWaitingLobby();
  };

  return (
    <div className={`page game-page ${gameState.state === 'STARTED' ? 'game-page-live' : ''}`}>
      <Navbar wide={gameState.state === 'STARTED'}>
        <span className="room-chip">
          Room <span className="room-chip-code">{roomId}</span>
        </span>
        <button type="button" className="btn btn-ghost room-leave" onClick={leaveRoom}>
          Leave room
        </button>
      </Navbar>

      {renderBody()}
    </div>
  );
}

export default GameRoom;
