# Developer Guide — AI Fitness Coach

This guide documents the local development workflow used by the project.

## Prerequisites

- Docker Desktop or Docker Engine with Compose
- Python 3.14 (matches GitHub Actions)
- Node.js 22 with npm (matches GitHub Actions)
- Ollama installed locally, with access to a compatible model

## Directory layout

```text
ai-fitness-coach/
├── .env.example                # Docker Compose PostgreSQL variables
├── compose.yaml                # PostgreSQL service
├── backend/
│   ├── .env.example            # Database, JWT, optional Ollama config
│   ├── app/                    # FastAPI routes, schemas, models and services
│   ├── migrations/             # Alembic revisions
│   ├── requirements.txt
│   └── tests/
├── frontend/
│   ├── .env.example            # Frontend API base URL
│   └── src/                    # React and TypeScript source
└── docs/
```

## Application environments

The application supports development, test, and production
configuration through environment variables.

### Backend

- `APP_ENV`: development, test, or production.
- `CORS_ORIGINS`: Comma-separated allowed frontend origins.
- `DATABASE_URL`: PostgreSQL connection URL.
- `JWT_SECRET_KEY`: Random 32-byte secret encoded as 64 hex characters.
- `ACCESS_TOKEN_EXPIRE_MINUTES`: JWT lifetime.
- `OLLAMA_HOST`: Address of the Ollama server.
- `OLLAMA_MODEL`: Configured local model.

Production requires explicitly configured HTTPS CORS origins.
The backend checks that the list is nonempty. Verify that each
origin uses HTTPS before deploying.

Do not commit actual credentials or production secrets.

### Frontend

`VITE_API_BASE_URL` controls the backend API address.

The variable is embedded at build time and is publicly visible.
It must contain a browser-accessible API URL.

## Environment setup

### Repository root: Docker Compose

```bash
cp .env.example .env
```

Edit `.env`:

```dotenv
POSTGRES_USER=fitness_app
POSTGRES_PASSWORD=choose_a_local_password
POSTGRES_DB=fitness_coach
```

Start the database:

```bash
docker compose up -d db
docker compose ps
```

The Compose mapping is `127.0.0.1:5434:5432`. Use **5434** when connecting from Python on the host. The database volume persists data between container restarts.

### Backend settings

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` using the same PostgreSQL credentials:

```dotenv
DATABASE_URL=postgresql+psycopg://fitness_app:choose_a_local_password@127.0.0.1:5434/fitness_coach
TEST_DATABASE_URL=postgresql+psycopg://fitness_app:choose_a_local_password@127.0.0.1:5434/fitness_coach_test
JWT_SECRET_KEY=replace_with_random_secret
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=qwen3:4b
OLLAMA_TIMEOUT_SECONDS=120
```

Generate your own strong JWT secret. The `OLLAMA_*` settings are optional: the values shown are the backend defaults. Never commit `.env` or credentials to Git.

Set up Python and apply migrations to the **development** database:

```bash
python3.14 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
alembic upgrade head
alembic current
```

Run the backend from `backend/`:

```bash
uvicorn app.main:app --reload
```

- API: `http://127.0.0.1:8000`
- Swagger UI: `http://127.0.0.1:8000/docs`
- Health check: `http://127.0.0.1:8000/health`

### Ollama

```bash
ollama pull qwen3:4b
ollama list
```

Run `ollama serve` if the Ollama server is not already started by the desktop application/service. If you change `OLLAMA_MODEL`, download that model and update `backend/.env` accordingly. An Ollama server failure can cause generation to return HTTP 503.

### Frontend

From the repository root:

```bash
cd frontend
cp .env.example .env
npm ci
npm run dev
```

The frontend reads `VITE_API_BASE_URL` and defaults to `http://127.0.0.1:8000`. Vite normally serves the app at `http://localhost:5173`; the backend CORS configuration allows that origin.

## Full-stack Docker development

The application can run using Docker Compose with three
containers: PostgreSQL, FastAPI, and React/Nginx.

Ollama runs on the host machine.

### Files

- `compose.yaml`: Existing PostgreSQL configuration
- `compose.app.yaml`: Backend and frontend services
- `backend/Dockerfile`: FastAPI runtime image
- `frontend/Dockerfile`: React build and Nginx image
- `frontend/nginx.conf`: SPA route fallback

### Start

Ensure root `.env` and `backend/.env` are configured.

From the repository root:

```bash
docker compose -f compose.yaml -f compose.app.yaml up --build -d
```

### Check status

```bash
docker compose -f compose.yaml -f compose.app.yaml ps
```

### View logs

```bash
docker compose -f compose.yaml -f compose.app.yaml logs -f backend
```

### Stop

```bash
docker compose -f compose.yaml -f compose.app.yaml down
```

This stops the containers without removing the PostgreSQL
named volume.

Do not use `down -v` unless intentionally deleting database data.

### Networking

- Frontend: localhost:5173
- Backend: 127.0.0.1:8000
- PostgreSQL from host: 127.0.0.1:5434
- PostgreSQL from backend container: db:5432
- Ollama from backend container:
  http://host.docker.internal:11434

### Limitations

This setup is for local containerized testing.

It does not yet include public HTTPS, a domain name,
production secrets management, database backups,
or hardened production infrastructure.

## Backend health and readiness

The FastAPI backend exposes two monitoring endpoints.

### Liveness

`GET /health`

Returns HTTP 200 when FastAPI is responding.

This endpoint does not check external dependencies.

### Readiness

`GET /ready`

Runs a lightweight PostgreSQL query.

- HTTP 200: database connection is available.
- HTTP 503: database connection is unavailable.

The readiness endpoint does not require authentication.

### Local verification

```bash
curl -i http://127.0.0.1:8000/health
curl -i http://127.0.0.1:8000/ready
```

### Important limitations

- Database connectivity does not verify migration state.
- Ollama availability is not a readiness requirement.
- These endpoints do not verify end-to-end workout generation.
- Health endpoints must not expose sensitive configuration details.

## Test database setup

The automated backend tests connect to **`fitness_coach_test`**, not the development database. They reject unexpected database names as a safety guard. Create the test database once using the running Compose service:

```bash
# From the repository root; run only if the database does not exist yet.
docker compose exec db psql -U fitness_app -d postgres -c "CREATE DATABASE fitness_coach_test OWNER fitness_app;"
```

If the test database already exists, skip the creation command. The root Compose environment specifies the username; replace `fitness_app` if you changed it.

Apply all migrations separately to the **test** database:

```bash
# From backend/, with .venv active.
# The script reads backend/.env without exposing the connection string in a command.
python - <<'PY'
import os
import subprocess
from pathlib import Path
from dotenv import dotenv_values

values = dotenv_values(Path('.env'))
test_url = os.environ.get('TEST_DATABASE_URL') or values.get('TEST_DATABASE_URL')
if not test_url or not test_url.endswith('/fitness_coach_test'):
    raise SystemExit('Expected TEST_DATABASE_URL ending in /fitness_coach_test')
subprocess.run(['alembic', 'upgrade', 'head'], check=True,
               env={**os.environ, 'DATABASE_URL': test_url})
PY
```

That step is important after **every schema migration**. Updating the development database alone is not enough.

Run backend tests:

```bash
python -m pytest -q
```

The test suite uses mocked Ollama provider calls; the AI service does not need to run for normal backend tests.

## Frontend checks

From `frontend/`:

```bash
npm test
npm run lint
npm run build
```

## Schema changes and Alembic

After modifying a SQLAlchemy model, from `backend/`:

```bash
alembic revision --autogenerate -m "describe schema change"
```

**Inspect the generated migration before running it.** Confirm the upgrade/downgrade operations and ensure it does not duplicate an existing migration. Then apply it to the development database:

```bash
alembic upgrade head
alembic current
```

Use the test-database procedure above to apply the same migration to `fitness_coach_test`. Commit the migration file under `backend/migrations/versions/` with the model change.

### Persisted coaching schema

`workout_plans.coaching_explanation` is a nullable `JSONB` column. AI-generated plans created after the Sprint 8 persistence feature store an object shaped like:

```json
{
  "summary": "Personalized training summary",
  "exercises": [
    {
      "exercise_name": "Bodyweight Squat",
      "exercise_order": 1,
      "explanation": "Reason for this prescription"
    }
  ]
}
```

Manual plans and older saved plans may contain `NULL`. The AI generation endpoint continues to return `coaching`; saved-plan GET endpoints expose `coaching_explanation`.

## Progress analytics

Sprint 9 introduces frontend-based progress analysis using existing
authenticated workout session and exercise log endpoints.

### Data flow

1. The Progress page loads workout sessions and the fitness profile.
2. It fetches exercise logs for completed sessions.
3. Pure TypeScript utilities calculate:
   - Aggregate training statistics
   - Daily activity and training volume by local completion date
   - Per-exercise performance summaries
   - Personal records and session comparisons
   - Weekly goal progress and consistency streaks
4. The coaching insights utility generates deterministic feedback.
5. React components display the results.

### Key files

- `frontend/src/utils/exercisePerformance.ts`
- `frontend/src/utils/exerciseTrends.ts`
- `frontend/src/utils/trainingConsistency.ts`
- `frontend/src/utils/coachingInsights.ts`
- `frontend/src/pages/ProgressPage.tsx`

### Calculation rules

- Only completed sessions contribute to performance statistics.
- Repetition and external-weight records are tracked separately.
- Missing weight data is distinct from an explicitly logged 0 kg.
- Weekly consistency uses Monday-based UTC calendar weeks.
- Weekly goals use the user's current fitness profile setting.
- Coaching insights summarize recorded performance without making
  medical assessments or automatically prescribing heavier loads.

### Limitations

- Analytics are calculated in the frontend rather than persisted
  in dedicated backend summary tables.
- Exercise names are used to group performance records.
- Comparisons do not account for technique, effort, recovery,
  or differences in training intensity.
- The current weekly goal is applied to historical consistency;
  previous goal settings are not stored.
- Workout counts represent completed sessions, not necessarily
  distinct days of exercise.

## Workflow and CI

The `.github/workflows/ci.yml` workflow runs on pushes to `main` and pull requests targeting `main`.

- Frontend: Node.js 22, `npm ci`, build, lint, tests.
- Backend: Python 3.14, PostgreSQL 18 service, install requirements, `alembic upgrade head`, pytest.

A push to a feature branch alone does not trigger the existing workflow. Open a pull request against `main`, inspect the **Checks** tab, and address failures before merging.

## Troubleshooting

**`column "coaching_explanation" does not exist`:** Confirm you applied the Sprint 8 migration to the database mentioned in the traceback. Backend test failures commonly mean `fitness_coach_test` was not migrated.

**PostgreSQL authentication failed:** Confirm `.env` credentials agree with `backend/.env`. Environment changes do not automatically change an already-initialized persistent PostgreSQL volume.

**Connection refused on port 5434:** Check `docker compose ps`, service health, and the published `127.0.0.1:5434` mapping.

**Ollama generation returns 503:** Check that Ollama is running, the model shown by `ollama list` matches `OLLAMA_MODEL`, and the backend can reach `OLLAMA_HOST`.

**`ModuleNotFoundError` for a local script:** Run `python -m` from the directory containing the relevant top-level Python package/module, with the backend virtual environment active.

**Frontend cannot reach backend:** Ensure Uvicorn is running on port 8000, `VITE_API_BASE_URL` points to it, and you're visiting the frontend from the allowed `http://localhost:5173` origin.

## Notes and limitations

- Workout personalization uses recent **completed** sessions and enforces equipment and progression constraints.
- Existing coaching explanations are snapshots of the generated workout, not re-generated on each retrieval.
- Historical workouts created before explanation persistence may not have coaching text.
- The exercise catalog and repetition-based workout schema are intentionally limited at this stage.
