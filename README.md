# CodeDuel

Head-to-head coding races. Two or more players join a room, get the same freshly generated algorithm problem, and the first submission to pass every test wins.

![Java](https://img.shields.io/badge/Java-17-orange.svg)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.2-brightgreen.svg)
![React](https://img.shields.io/badge/React-18-blue.svg)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Flyway-336791.svg)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

![A live round: problem statement on the left, code editor on the right, test results below](assets/race.png)

## How a round works

**1. Open a room and choose what to race on.** The host gets a six-character code to share, then picks a topic, a difficulty and an optional focus.

![Lobby with the room code, both players and the problem setup](assets/lobby.png)

**2. Pick one of three generated problems.** The backend asks the model for three ideas first, so the host chooses before the full problem is written.

![Three generated problem options](assets/pick-problem.png)

**3. Race.** Everyone gets the statement at the same moment. Each submission runs against the problem's sample and hidden tests, and the room sees how many passed.

**4. First to pass every test wins.**

![Result screen announcing the winner](assets/result.png)

## Features

- **Generated problems.** Problems come from OpenAI (`gpt-4o-mini`) in two steps: three title options, then a full statement with constraints, 2 to 3 sample tests, 10 hidden tests and starter code.
- **Real-time rooms.** Room state is pushed to every player over STOMP on a SockJS WebSocket. A player who refreshes mid-round reconnects to the same seat.
- **In-browser editor.** Monaco editor with Python, Java, C++ and JavaScript.
- **Sandboxed judging.** Submissions run on the [Piston](https://github.com/engineer-man/piston) execution API, one test at a time, stopping at the first failure. The server enforces a language allow-list and a 10 KB code limit.
- **Accounts.** Email and password sign-up (BCrypt), or Google sign-in through OAuth2.

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI[React + Vite]
        Editor[Monaco editor]
    end

    subgraph Backend[Spring Boot]
        REST[REST controllers]
        WS[STOMP WebSocket broker]
        Game[Game service<br/>in-memory rooms]
        Gen[Problem generation]
        Judge[Code execution]
        Sec[Spring Security<br/>JWT, OAuth2, rate limits]
    end

    UI -- REST --> REST
    UI <-- STOMP over SockJS --> WS
    REST --> Game
    WS --> Game
    Game --> Gen
    Game --> Judge
    Gen --> OpenAI[(OpenAI API)]
    Judge --> Piston[(Piston API)]
    Backend --> DB[(PostgreSQL)]
```

### Engineering notes

- **Messaging.** Clients subscribe to `/topic/room/{roomId}` and send `join`, `start` and `submit` messages to `/app/game/{roomId}/...`. Every change is broadcast as one full room snapshot, so clients never have to merge partial updates.
- **Authentication.** A 15-minute JWT is set as an `httpOnly` cookie, backed by a 7-day refresh token that is rotated on every use and can be revoked for all devices. The WebSocket handshake is authenticated with the same JWT and rejects connections from other origins.
- **Abuse protection.** Bucket4j rate limits the login, registration, room creation and problem generation endpoints per client IP. A filter adds security headers, including a Content Security Policy.
- **Untrusted HTML.** Generated statements are sanitized on the server with the OWASP Java HTML Sanitizer and again in the browser with DOMPurify before rendering.
- **Data.** Users, refresh tokens, test cases and submissions are stored in PostgreSQL. The schema is versioned with 10 Flyway migrations. User lookups for JWT validation go through a Caffeine cache.
- **Tests.** 27 JUnit tests cover the authentication flow, refresh token rotation and HTML sanitization.

## Tech stack

| Layer | Technology |
| --- | --- |
| Backend | Java 17, Spring Boot 3.2 (Web, WebSocket, Security, Data JPA, Validation) |
| Auth | JWT (jjwt), Google OAuth2, BCrypt, Bucket4j |
| Data | PostgreSQL, Flyway, HikariCP, Caffeine |
| Frontend | React 18, Vite, React Router, Tailwind CSS, Monaco Editor |
| Real-time | STOMP over SockJS |
| External services | OpenAI API, Piston API |

## Run it locally

### Prerequisites

- Java 17 or newer, and Maven
- Node.js 18 or newer
- PostgreSQL
- An OpenAI API key

### 1. Configure

```bash
git clone https://github.com/yogyam/CodeDuel.git
cd CodeDuel

cp backend/.env.example backend/.env    # then fill in the values
cp frontend/.env.example frontend/.env
```

`backend/.env` needs your database credentials, a `JWT_SECRET` of at least 32 characters (`openssl rand -base64 32`) and `OPENAI_API_KEY`. The Google OAuth values are only needed for Google sign-in.

Submissions are judged by a Piston server. The public instance requires an authorization token, so either set `PISTON_API_AUTHORIZATION` to that token's `Authorization` header value, or [run Piston yourself](https://github.com/engineer-man/piston#installation) and point `PISTON_API_URL` at it.

Create the database:

```bash
createdb codeduel
```

### 2. Start

The script checks PostgreSQL, loads `backend/.env`, and starts both apps:

```bash
./start.sh     # frontend on http://localhost:5173, backend on http://localhost:8080
./stop.sh
```

Or start each app yourself:

```bash
# Backend. Spring does not read .env files, so export the variables first.
cd backend
set -a && source .env && set +a
mvn spring-boot:run

# Frontend, in a second terminal
cd frontend
npm install
npm run dev
```

Flyway creates the tables the first time the backend starts.

### 3. Test

```bash
cd backend && mvn test
```

To try a round on one machine, sign in as two different users in two browser profiles, create a room in one and join it from the other.

## Project layout

```
backend/src/main/java/com/coderace/
  controller/   REST endpoints and WebSocket message handlers
  service/      game rooms, problem generation, code execution, auth
  security/     JWT filter, rate limiting, WebSocket interceptors
  config/       Spring Security, CORS, WebSocket and cache setup
backend/src/main/resources/db/migration/   Flyway migrations
frontend/src/
  components/   pages and UI pieces (lobby, race, editor)
  services/     REST client and WebSocket client
  contexts/     authentication state
```

## Known limitations

- Active rooms are held in memory, so they are lost when the backend restarts and the backend runs as a single instance.
- Each test is a separate request to Piston with a short pause between them, so judging a submission against all tests takes a few seconds.
- The room shows the latest submission's test count, not a separate count for each player.

## License

MIT. See [LICENSE](LICENSE).
