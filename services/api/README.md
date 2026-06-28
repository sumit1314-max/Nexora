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
| PATCH | `/v1/tasks/:id` | yes | flip task status |
| POST | `/v1/assistant/query` | yes | ask your second brain (cited) |
| GET | `/v1/notifications` | yes | list notifications |
| POST | `/v1/notifications/register-token` | yes | register FCM token |
| POST | `/v1/notifications/test` | admin | send test push |

## Architecture notes
- **Auth:** verify Firebase ID token (`requireAuth`), RBAC via custom claims (`requireRole`).
- **Two enforcement layers:** this API + Firestore/RTDB security rules.
- **Errors:** RFC-7807 envelope.
- **Observability:** prom-client `/metrics`, pino structured+redacted logs.
- **Env:** validated at boot; missing required vars → process exits (no silent defaults).

## Set first admin (one-time)
```js
// node REPL with admin SDK initialized:
await admin.auth().setCustomUserClaims("<uid>", { role: "admin" });
// user must re-login to refresh the ID token
```

## TODO (Phase 1 continued)
- Capture/session/Storage upload + segment write (1.4)
- Privacy: recording modes, consent, export, delete/erasure (1.11)
- Wire `sendNotification` into commitment-due scheduler
- Tests (vitest): auth, RBAC cross-user denial, validation
