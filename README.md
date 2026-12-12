# AI Fitness Coach

A full-stack fitness planning and workout tracking web application that uses a locally hosted Ollama model to generate personalized workout plans from fitness preferences and recent completed workout history.

## Features

- **Accounts:** User registration, login, and JWT-authenticated endpoints.
- **Fitness profiles:** Training goal, experience level, available equipment, preferred workout frequency, and session duration.
- **AI workout generation:** Local Ollama (`qwen3:4b` by default) generates workouts tailored to the profile and recent completed workouts.
- **Workout safeguards:** Exercise-catalog and equipment validation, set/rep progression limits, adjustments, and validation retries.
- **Personalized coaching:** Workout-level summaries and exercise-specific explanations saved with new AI-generated plans and available when those plans are reopened.
- **Workout tracking:** Start and finish or abandon sessions, record performed sets, and review workout history.
- **Exercise performance:** Review total sets, total repetitions,
  best-set repetitions, maximum logged weight, and sessions per exercise.
- **Personal records:** Track repetition and external-weight records,
  historical performance, and changes between completed sessions.
- **Training consistency:** Compare completed workouts against the
  weekly target configured in the fitness profile.
- **Performance insights:** View rule-based coaching observations
  generated from workout records and weekly consistency data.
- **Progress dashboard:** Navigate between training summaries,
  coaching insights, consistency, activity charts, and exercise records.
- **Dashboard:** Responsive layout, saved workout filtering/sorting, and workout-generation status and error feedback.

## Technology

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, React Router, Vitest |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy, Alembic, pytest |
| Database | PostgreSQL 18 via Docker Compose |
| Local AI | Ollama; default model `qwen3:4b` |
| CI | GitHub Actions (frontend build/lint/tests and backend tests with PostgreSQL) |

The default AI integration is **Ollama running locally**, not an OpenAI API subscription. A downloaded model and enough local system resources are required.

## Quick start

Prerequisites: Docker with Compose, Python 3.14, Node.js 22, npm, and Ollama.

### 1. Start PostgreSQL

From the repository root:

```bash
cp .env.example .env
# Edit .env to choose your local POSTGRES_PASSWORD.
docker compose up -d db
```

The database is exposed locally on port **5434** (the container uses port 5432).

### 2. Configure and start the backend

```bash
cd backend
cp .env.example .env
# Edit DATABASE_URL and TEST_DATABASE_URL to use the same password as the root .env.
# Set a unique, randomly generated JWT_SECRET_KEY.
python3.14 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```

Backend: `http://127.0.0.1:8000`  
API documentation: `http://127.0.0.1:8000/docs`

### 3. Set up the local model

In another terminal:

```bash
ollama pull qwen3:4b
ollama list
```

Ensure the Ollama server is running, typically at `http://localhost:11434`. If not started by the Ollama desktop application or service, run `ollama serve` in a separate terminal. Optional backend environment overrides:

```dotenv
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=qwen3:4b
OLLAMA_TIMEOUT_SECONDS=120
```

### 4. Start the frontend

In another terminal, from the repository root:

```bash
cd frontend
cp .env.example .env
npm ci
npm run dev
```

Visit `http://localhost:5173` (the normal Vite development address).

## Full-stack Docker setup

The application can run with Docker Compose:

- PostgreSQL 18 database
- FastAPI backend
- React frontend served by Nginx

Ollama runs separately on the host computer.

### Prerequisites

- Docker Desktop with Compose
- Ollama with the configured model
- Root `.env` with PostgreSQL credentials
- `backend/.env` with JWT and application settings

### Start

From the repository root:

```bash
docker compose -f compose.yaml -f compose.app.yaml up --build -d
```

### Application addresses

- Frontend: http://localhost:5173
- Backend: http://127.0.0.1:8000
- API documentation: http://127.0.0.1:8000/docs
- Readiness: http://127.0.0.1:8000/ready

### Stop

```bash
docker compose -f compose.yaml -f compose.app.yaml down
```

This preserves the PostgreSQL named volume.

### Limitations

This configuration is designed for local containerized use.

Public production deployment requires additional work,
including HTTPS, secret management, database backups,
container hardening, and deployment monitoring.

## Tests

The backend tests use a **separate** PostgreSQL database named `fitness_coach_test`. Set it up and migrate it before running pytest. See [Developer Guide](docs/development.md#test-database-setup).

```bash
# From backend/, with the virtual environment active and test DB ready
python -m pytest -q

# From frontend/
npm test
npm run lint
npm run build
```

## Core API routes

| Endpoint | Description |
| --- | --- |
| `GET /health` | Backend health check |
| `GET /ready` | PostgreSQL connectivity check (200 if available, 503 if unavailable) |
| `POST /auth/register` | Register account |
| `POST /auth/login` | Obtain access token |
| `POST /fitness-profiles` | Create fitness profile |
| `POST /ai-workouts/generate` | Generate and save a validated AI workout with coaching |
| `GET /workout-plans` | List the signed-in user's saved plans |
| `GET /workout-plans/{plan_id}` | Fetch a saved plan, including available coaching |

Additional session, exercise-log, history, and profile routes are available in the interactive API documentation at `/docs`.

## How personalization works

1. The backend authenticates the user and loads their fitness profile.
2. It selects recent completed workout sessions, up to five.
3. Ollama proposes a workout using that context.
4. The backend validates catalog/equipment compatibility, adjusts excessive progression, and checks progression rules; invalid proposals may be retried.
5. It builds coaching explanations and saves the validated plan, exercises, and explanation in PostgreSQL.
6. The frontend displays the new workout and can retrieve its stored coaching on later visits.

Older saved plans may have no coaching explanation because this data was not stored before Sprint 8.

## Known limitations

- The AI runs locally; generation requires a running Ollama service and downloaded compatible model.
- Supported exercise choices are constrained by the backend exercise catalog; this is not a general-purpose workout generator.
- Repetition-based plans do not yet model rest periods, timed holds, or detailed per-set prescriptions.
- This is an evolving development project, not a clinical exercise-prescription system.

## Development and contributions

Follow the [Developer Guide](docs/development.md) for database setup, environment variables, tests, migrations, troubleshooting, and the GitHub Actions workflow. Work on a feature branch, run automated checks, and open a pull request targeting `main`.
