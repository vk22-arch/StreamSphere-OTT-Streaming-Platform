# Mandatory assessment mapping
1. Streaming frontend — `apps/web/app/page.tsx`: discovery, search, detail/player modal, account sign-in.
2. Streaming backend APIs — Express routes in `apps/api/src/app.ts`.
3. Media database — Prisma schema includes content, assets, jobs, subscriptions, sessions, progress and playlists.
4. Streaming security — JWT RBAC, protected routes, entitlement check, 5-minute signed playback token and session validation.
5. Python media processing — FastAPI `/media/validate` metadata/format/size validation; sandbox metadata processor.
6. FastAPI recommendations — `/recommendations` genre-affinity ranking with popularity fallback.
7. Playback engine — session expiry, concurrent session limit, progress upsert and entitlement recheck.
8. Media integrations — local demo playback URL, idempotent processing job, sandbox subscription. Real payment/CDN/email vendors intentionally not claimed.
9. Docker media infrastructure — Compose services for web, API, processor, PostgreSQL and Redis.
10. Git media workflow — `.gitignore`, schema and release notes; create protected branches in GitHub repository settings.
11. Streaming CI/CD — `.github/workflows/ci.yml` runs API and Python tests.
12. Streaming testing — API tests plus Python tests for validation and fallback. Extend with staging integration/browser tests.
13. API documentation — Swagger UI at `/api-docs`, Postman collection.
14. Streaming deployment — `docs/OPERATIONS.md` describes HTTPS, secrets, storage, backups and monitoring deployment tasks.
15. Incident simulation — `docs/INCIDENT-RUNBOOK.md` includes reproduction, diagnosis and recovery procedures.
