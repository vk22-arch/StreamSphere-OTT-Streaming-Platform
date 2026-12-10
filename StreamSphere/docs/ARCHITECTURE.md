# Architecture
```text
Browser -> Next.js UI -> Express REST API -> PostgreSQL
                             |             -> Redis (coordination/health integration)
                             +-> FastAPI media processor / analytics
                             +-> Sandbox media adapter (sample CDN URL)
```
Express is the single owner of subscription, user, playback and catalog records. Python receives validated payloads and returns processing/analytics results; it does not write business records. API calls are versionable under `/api`; errors use `{error:{message}}`; lists are paginated. Database uniqueness constraints protect user email, one subscription per user, progress per user/content, playlist membership and job idempotency.
