# StreamSphere
OTT video catalog, subscription entitlements, playback sessions, playlists, watch progress and media processing demo.

## Stack
- Next.js App Router + TypeScript + Tailwind (web)
- Express + TypeScript + Prisma (business API)
- PostgreSQL + Redis
- FastAPI + Python worker (media metadata/thumbnail job and recommendation analytics)
- Docker Compose, GitHub Actions, OpenAPI, Jest/Supertest and pytest

> This is a runnable learning/demo implementation. Media files are local test assets and playback uses a sample MP4 URL. Payment, email, object storage/CDN and transcoding are sandbox adapters, not production vendor integrations. Configure real providers and HTTPS before production.

## Quick start (Docker)
1. Install Docker Desktop and start it.
2. Copy `.env.example` to `.env`.
3. Run `docker compose up --build`.
4. Open:
   - Web: http://localhost:3000
   - API: http://localhost:4000/api/health
   - Swagger: http://localhost:4000/api-docs
   - Python service: http://localhost:8000/docs
5. Sign in with demo credentials: `viewer@streamsphere.local` / `Stream123!` or `admin@streamsphere.local` / `Stream123!`.

The API runs migrations and seeds demo data on startup. To run tests:
```bash
cd apps/api && npm install && npm test
cd ../../services/processor && pip install -r requirements.txt && pytest
```
For local development without Docker, start PostgreSQL and Redis, install dependencies in each app, set the same environment variables, run `npx prisma migrate deploy && npm run seed`, then run `npm run dev` in `apps/api`, `npm run dev` in `apps/web`, and `uvicorn app.main:app --reload --port 8000` in `services/processor`.

## Demo walkthrough
1. Browse catalog and open a title.
2. Sign in as viewer. Start playback; the API checks active subscription and creates a short-lived, signed playback token.
3. Update progress and add the title to a playlist.
4. Sign in as admin to create/publish content and submit a media processing job.
5. Open `/api-docs` and `/docs` to explore the APIs.

## Roles
`VIEWER`, `EDITOR`, `MEDIA_OPS`, `SUPPORT`, `ADMIN`. API authorization is enforced server-side. Seed users are for local demos only.

## Architecture and ownership
- Next.js owns presentation and client-side navigation only.
- Express owns authoritative users, catalog, subscriptions, entitlements, assets, playback sessions, playlists and progress.
- PostgreSQL is the system of record; Prisma schema/migrations define constraints.
- Redis is used for health/readiness and job coordination integration point.
- FastAPI owns bounded media metadata validation and synthetic recommendation ranking; it does not duplicate authoritative business records.
- Local media adapter simulates object storage/CDN. Signed playback tokens expire and are verified on every playback authorization request; an old token is not a permanent entitlement.

## Important API routes
- `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/catalog`, `GET /api/catalog/:id`, `POST /api/catalog` (EDITOR/ADMIN)
- `POST /api/playback/:contentId/authorize`, `POST /api/playback/validate`, `POST /api/playback/progress`
- `GET/POST /api/playlists`, `POST /api/playlists/:id/items`
- `GET/POST /api/subscriptions`
- `POST /api/media/upload`, `POST /api/media/:id/process`
- `GET /api/analytics/overview`
- `GET /api/health`, `GET /api/ready`

## Security and operational notes
- Change all secrets; `.env` is ignored. Use HTTPS, managed secrets, private networking, backups and rate limiting in production.
- JWT access tokens are short-lived. Refresh-token rotation/revocation is represented by a persisted session model and can be extended for production.
- Playback token lifetime is 5 minutes. Validation checks signature, expiry, session and current subscription state.
- Processing job creation is idempotent by `idempotencyKey`; retry-safe state transitions are enforced.
- Request IDs, structured request logs, health/readiness endpoints and graceful shutdown are included.
- Upload endpoint accepts metadata and a local demo file reference; do not expose it to the public internet without malware scanning, size limits and signed upload URLs.
- CI workflow runs API and processor tests. Add Playwright browser tests and real provider contract tests when integrating vendors.

## Assessment coverage
All 15 handbook areas have implementation/documentation entry points. See `docs/ASSESSMENT-MAP.md`, `docs/ARCHITECTURE.md`, `docs/OPERATIONS.md`, `docs/INCIDENT-RUNBOOK.md` and `postman/StreamSphere.postman_collection.json`.
