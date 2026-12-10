# Operations and deployment
- Build immutable Docker images and deploy behind a reverse proxy (Caddy/Nginx) with HTTPS.
- Store JWT, playback, DB and provider secrets in a cloud secret manager; never commit `.env`.
- Use managed PostgreSQL with automated daily backups, point-in-time recovery and quarterly restore drills.
- Use private object storage and signed upload URLs; enable malware scanning, content-type inspection and upload size limits.
- Configure CDN origin access controls and short-lived signed playback URLs; validate entitlement at session creation and renewal.
- Add Redis-backed BullMQ/Celery workers, dead-letter queue, bounded retries with exponential backoff and operator replay.
- Monitor request latency/error rate, DB pool, Redis health, job age/failure count, storage availability and playback authorization denials.
- Set CPU/memory limits for media workers and graceful shutdown/drain.
- CI currently runs automated API and Python tests; add container scan, dependency scan, Playwright and staging deployment after adding deployment credentials.
