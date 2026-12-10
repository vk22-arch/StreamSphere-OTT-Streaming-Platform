# Incident simulations and runbook
## Failed transcoding
Check job state/attempts and worker logs; validate source MIME/size; retry with the same idempotency key only after confirming the previous job state. Keep failed job details for operator review.
## Playback interruption
Check API health, session expiry, playback token expiry, origin/CDN status and client network. Re-authorize through API; do not extend a stale token.
## Entitlement mismatch / replay
Reproduce with an expired subscription and an old token. `POST /api/playback/validate` checks token signature, session expiry/revocation and current subscription. Expected result: 403/401, never a media URL.
## High API/CDN latency
Correlate request IDs; inspect p95/p99, DB slow queries, connection pool, Redis and CDN origin latency. Apply cache only to public catalog data; do not cache entitlement decisions.
## Storage outage
Stop new upload acceptance, preserve metadata, alert media ops, check storage health and retry idempotently after recovery. Never mark a job successful until the output is verified.
## Evidence template
Record timestamp, request ID, affected endpoint/content ID, observed status, root cause, mitigation, regression test and follow-up action.
