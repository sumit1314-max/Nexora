# @nexora/api

TypeScript + Express + `firebase-admin` API service for NEXORA.

## Run
```bash
cp .env.example .env   # fill in Firebase + AI keys
npm run dev            # http://localhost:4001
```

## Endpoints (v1)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | — | liveness |
| GET | `/metrics` | — | Prometheus metrics |
| GET | `/v1/auth/whoami` | yes | verified identity + role |
| POST | `/v1/auth/roles` | admin | assign role (custom claim) |
| GET | `/v1/me` | yes | own profile (lazily created) |
| PATCH | `/v1/me` | yes | update profile |
| GET | `/v1/memories?type=&limit=` | yes | list memories |
| GET | `/v1/commitments?status=open` | yes | "what did I promise?" |
| GET | `/v1/tasks?status=` | yes | list the caller's tasks |
| PATCH | `/v1/tasks/:id` | yes | flip task status |
| GET | `/v1/devices` | yes | list registered devices |
| POST | `/v1/devices` | yes | register a device (pendant/mobile/desktop/web) |
| POST | `/v1/sessions` | yes | start a capture session (requires active consent) |
| POST | `/v1/sessions/:id/end` | yes | end a session |
| GET | `/v1/sessions` | yes | list own sessions |
| POST | `/v1/sessions/:id/segments` | yes | upload one raw audio chunk → STT + segment write + background extraction |
| POST | `/v1/sessions/:id/summarize` | yes | meeting summary over all of a session's segments |
| POST | `/v1/assistant/query` | yes | ask your second brain (cited) |
| GET | `/v1/notifications` | yes | list notifications |
| POST | `/v1/notifications/register-token` | yes | register FCM token |
| POST | `/v1/notifications/test` | admin | send test push |
| POST | `/v1/consents` | yes | grant a consent (e.g. scope=session) |
| GET | `/v1/consents` | yes | list own consents |
| POST | `/v1/consents/:id/revoke` | yes | revoke a consent |
| GET | `/v1/privacy/export` | yes | JSON export of all own data |
| POST | `/v1/privacy/erase` | yes | right-to-erasure (keeps consents/audit_logs as compliance record) |
| GET | `/v1/admin/users` | admin | list users |
| GET | `/v1/admin/ai_tasks` | admin | AI job log |
| GET | `/v1/admin/audit_logs` | admin | audit log |

## Architecture notes
- **Auth:** verify Firebase ID token (`requireAuth`), RBAC via custom claims (`requireRole`).
- **Two enforcement layers:** this API + Firestore/RTDB security rules.
- **Errors:** RFC-7807 envelope.
- **Observability:** prom-client `/metrics`, pino structured+redacted logs.
- **Env:** validated at boot; missing required vars → process exits (no silent defaults).
- **Capture is fail-closed:** sessions can't be created without an active `session`-scope consent (mode='private' is the one exception, since it disables capture entirely).
- **Background jobs:** `src/jobs/commitmentDueScheduler.ts` runs an in-process interval (every 15 min, MVP — no external cron infra yet) that notifies once per commitment when it's overdue or due within 24h, guarded by `dueNotifiedAt` so it never double-sends.

## Set first admin (one-time)
```bash
node ../../scripts/set-first-admin.mjs <email>
# user must sign out/in to refresh the ID token
```

## Tests
```bash
npm run test       # vitest — firebase-admin is mocked, no real credentials needed
```

## TODO (Phase 2 candidates)
- Cloud Storage backend (currently local disk — deviation D9)
- FCM push (currently in-app only — deviation D3)
- Vendor/concierge marketplace (deviation D8 — open product decision)
