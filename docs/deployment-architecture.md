# AI Fitness Coach — Deployment Architecture

## Status

Proposed architecture for Sprint 11.

The current application runs locally using Docker Compose.
Public production hosting is not yet configured.

## Application Components

### Frontend
- React, TypeScript, Vite
- Publicly accessible over HTTPS
- Calls the FastAPI backend using VITE_API_BASE_URL
- Does not contain database or JWT secrets

### Backend
- Python, FastAPI, Uvicorn
- Runs in a Docker container
- Uses environment variables for production settings
- Provides /health and /ready endpoints
- Validates JWT access tokens

### Database
- PostgreSQL 18
- Persistent storage
- Accessible to backend only
- Requires migrations and backups

### AI Service
- Ollama with qwen3:4b
- Accessible to backend over a protected connection
- Must not expose an unauthenticated public API
- Requires sufficient CPU/GPU and memory resources

## Proposed Hosting

- Frontend: Cloudflare Pages
- Backend: Render Docker web service
- Database: Managed PostgreSQL
- AI: Private Ollama hosting (provider undecided)

These choices may be revised after evaluating cost,
performance, and hosting constraints.

## Environment Variables

Backend:
- APP_ENV=production
- CORS_ORIGINS
- DATABASE_URL
- JWT_SECRET_KEY
- ACCESS_TOKEN_EXPIRE_MINUTES
- OLLAMA_HOST
- OLLAMA_MODEL
- OLLAMA_TIMEOUT_SECONDS

Frontend:
- VITE_API_BASE_URL

## Deployment Sequence

1. Finalize hosting providers and budget.
2. Prepare production Docker configuration.
3. Provision PostgreSQL with backups.
4. Apply database migrations.
5. Deploy FastAPI and verify readiness.
6. Establish secure Ollama connectivity.
7. Deploy the frontend with HTTPS.
8. Test authentication and workout generation.
9. Configure monitoring and recovery procedures.

## Security Requirements

- HTTPS for public browser traffic
- Secrets stored outside Git
- No public database listener
- No unauthenticated public Ollama endpoint
- Restricted CORS origins
- Database backups
- Non-root container processes where practical
- Rate limiting before public availability
- Verify authentication persistence and JWT expiry

## Open Decisions

- Monthly infrastructure budget
- AI compute provider and hardware
- Whether the deployment must be continuously available
- Production domain name
- Backup retention
- Monitoring and alerting provider
