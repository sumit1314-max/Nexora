# 09 — API Design
## Nexora AI Memory Pendant

**[ADDED]** — no API exists in source. Style: **REST + JSON** for app/CRUD, **WebSocket** for live transcription, **webhooks** for async completion and safety events. Versioned under `/v1`. All responses use a consistent envelope and RFC-7807-style errors.

> **Auth:** OAuth2/OIDC; `Authorization: Bearer <JWT>`. Access tokens ~15 min, rotating refresh tokens. Device endpoints use device-scoped tokens from pairing. **Every endpoint is tenant/user-scoped server-side** (RLS + policy) — clients can never pass another user's id to read their data.

---

## 1. Conventions

**Success envelope**
```json
{ "data": { ... }, "meta": { "request_id": "...", "page": { "cursor": "...", "has_more": true } } }
```
**Error (RFC 7807)**
```json
{ "type": "https://api.nexora.ai/errors/validation",
  "title": "Validation failed", "status": 422,
  "detail": "due_at must be in the future",
  "request_id": "req_01J...", "errors": [{"field":"due_at","code":"future_required"}] }
```
**Standard codes:** 200/201 ok · 202 accepted (async) · 400/422 validation · 401 unauth · 403 forbidden · 404 · 409 conflict · 410 gone (deleted) · 429 rate-limited · 5xx. **Idempotency:** mutating endpoints accept `Idempotency-Key` header. **Pagination:** cursor-based. **Rate limits:** returned via `RateLimit-*` headers.

---

## 2. Auth & accounts

| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| POST | `/v1/auth/register` | Create account | none |
| POST | `/v1/auth/login` | Login → tokens | none |
| POST | `/v1/auth/refresh` | Rotate tokens | refresh |
| POST | `/v1/auth/mfa/verify` | MFA challenge | partial |
| POST | `/v1/auth/logout` | Revoke session | bearer |
| GET | `/v1/me` | Profile + plan | bearer |
| PATCH | `/v1/me` | Update profile | bearer |

**Rate limit:** login/register 5/min/IP (brute-force defense). **Security:** password hashing (argon2id), lockout/backoff, device fingerprint on refresh.

## 3. Device & pairing

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/v1/devices/pair` | Begin pairing (BLE handshake + OTP/QR) → device token |
| GET | `/v1/devices` | List devices (battery, firmware, last_seen) |
| PATCH | `/v1/devices/{id}` | Set mode, name |
| POST | `/v1/devices/{id}/unpair` | Remove device (revokes token) |
| GET | `/v1/devices/{id}/firmware` | OTA manifest (signed) |

**Validation:** pairing OTP TTL 5 min; one active pairing flow per device. **Security:** device token scoped to capture-only.

## 4. Capture & transcription

**Live transcription (WebSocket):** `wss://api.nexora.ai/v1/stream`
- Client → server: auth frame, then binary Opus chunks `{session_id, seq, audio}`.
- Server → client: `partial`/`final` transcript frames `{text, start_ms, end_ms, speaker, confidence}`.
- **Consent gate:** server validates session consent + mode on connect; closes 4403 if denied.

**Batch upload (offline buffer / app-only):**
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/v1/sessions` | Start session `{device_id?, mode, consent_id, location_label?}` → `session_id` |
| POST | `/v1/sessions/{id}/chunks` | Upload audio chunk (or presigned-URL flow) — `202 Accepted` |
| POST | `/v1/sessions/{id}/end` | Finalize → triggers pipeline |
| GET | `/v1/sessions/{id}` | Session status + transcript |
| GET | `/v1/sessions` | List (cursor, date filters) |

- **Presigned uploads:** `POST /v1/uploads/presign` returns an object-storage URL so large audio bypasses the API (cost + latency).
- **Webhook:** `transcript.finalized`, `memory.extracted` fire when async work completes (app also gets push).
- **Validation:** mode/consent enforced server-side; chunk size + format checked; dedupe by sha256. **Rate limit:** generous for capture (it's the core loop) but per-device cap to stop abuse.

## 5. Memory & search (the core value)

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/v1/memories` | List/filter by `type,person_id,from,to,cursor` |
| GET | `/v1/memories/{id}` | Single memory + provenance (source segment) |
| PATCH | `/v1/memories/{id}` | Confirm/edit extracted item |
| DELETE | `/v1/memories/{id}` | Delete (cascade aggregates) |
| POST | `/v1/search` | **Natural-language life search** |
| POST | `/v1/assistant/query` | **Conversational assistant** (RAG + agents) |

**`POST /v1/assistant/query`**
```json
// request
{ "query": "What did Priya say about pricing last week?",
  "filters": { "person": "Priya", "from": "2026-06-15", "to": "2026-06-22" },
  "speak": false }
// response
{ "data": {
   "answer": "Priya proposed a 12% discount for annual prepay on June 18.",
   "citations": [ { "memory_id": "...", "segment_id": "...", "occurred_at": "2026-06-18T14:05:00Z", "speaker": "Priya" } ],
   "confidence": 0.86 } }
```
- **Anti-hallucination contract:** the API **must** return `citations`; an answer with no supporting memory returns `"answer": null` + `"reason": "no_matching_memory"`. Never fabricate.
- **Tenant isolation:** retrieval restricted to caller's `user_id` (RLS); attempts to widen scope are ignored.
- **Rate limit:** assistant 60/min (cost-bearing); burst protection + per-user monthly AI budget enforcement (`402`/`429` with upgrade hint when exceeded).
- **Latency:** see doc 04 (p50 < 4 s MVP).

## 6. Tasks & commitments

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/v1/tasks?status=open` | Task list |
| PATCH | `/v1/tasks/{id}` | Update status (done/cancel), due |
| GET | `/v1/commitments?status=open` | Open promises (D6) |
| PATCH | `/v1/commitments/{id}` | Mark fulfilled/broken |

## 7. Analytics, goals, diary, coaching

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/v1/analytics/daily?date=` | Productivity score, time usage, deep work |
| GET | `/v1/analytics/trends?metric=&range=` | Trend series (productivity/habit/mood) |
| GET/POST/PATCH | `/v1/goals` | Manage goals + progress |
| GET | `/v1/habits` | Habit scores |
| GET | `/v1/diary?date=` | AI diary entry |
| GET | `/v1/coaching/today` | Daily coaching advice |

## 8. Privacy, consent & data rights (first-class)

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/v1/consents` | Consent log |
| POST | `/v1/consents` | Grant/revoke consent (scope, person, jurisdiction) |
| GET | `/v1/privacy/settings` | Modes, retention, sharing |
| PATCH | `/v1/privacy/settings` | Update |
| POST | `/v1/privacy/export` | Request full export → async `202` + webhook |
| POST | `/v1/privacy/delete` | Request erasure (account or scoped) → async, audited |

- **Security:** export/delete require re-auth (step-up); always audited; deletion returns a verifiable receipt.

## 9. Safety & family (Production)

| Method | Endpoint | Purpose | Notes |
|---|---|---|---|
| POST | `/v1/sos` | Trigger SOS (or device-initiated) | **Highest priority**, fan-out alerts < 10s |
| GET | `/v1/location/live` | Live location (self or consented dependent) | guardian-scoped |
| GET/POST | `/v1/geofences` | Manage safe zones | |
| GET | `/v1/safety/events` | Safety event feed | |
| POST | `/v1/guardian/links` | Establish guardian↔dependent link | scope + legal basis |
| PATCH | `/v1/guardian/links/{id}` | Adjust scopes / revoke | immediate revoke |

- **Webhooks/push:** `safety.sos`, `geofence.exit`, `fall.detected` → guardians + trusted contacts. Safety path runs on the high-availability tier.

## 10. Commerce / finance / health (Future — agent-backed)

Exposed as **agent actions** via `POST /v1/assistant/query` with tool execution, plus explicit confirm endpoints for money/irreversible actions:
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/v1/actions/confirm` | Confirm a proposed agent action (booking/payment/refill) with **step-up auth** |
| GET | `/v1/actions/{id}` | Action status |

- **Hard rule:** any payment / order / irreversible action is **proposed** by the agent but requires an explicit user confirmation with step-up auth — never auto-executed from passive listening.

## 11. Cross-cutting API strategy

- **Versioning:** URI `/v1`; additive changes only within a version; deprecation headers + ≥6-month sunset.
- **Rate limiting:** token-bucket per user + per IP + per endpoint class; AI endpoints additionally metered against the plan's monthly AI budget.
- **Security:** TLS 1.3; OWASP API Top 10 controls; input validation + output encoding; PII redaction before any external provider call; signed webhooks (HMAC) with retries; CORS locked to first-party origins.
- **Observability:** every response carries `request_id` correlating to traces/logs.
- **SDKs:** generate typed client from an **OpenAPI 3.1** spec (single source of truth) for RN/Next + partners.
- **Webhooks catalog:** `transcript.finalized`, `memory.extracted`, `commitment.due`, `safety.sos`, `geofence.exit`, `export.ready`, `delete.completed`.

## 12. Assumptions
1. **[ASSUMPTION]** REST+WS now; GraphQL only if client query complexity demands it later.
2. **[ASSUMPTION]** Audio uploads use presigned object-storage URLs to keep API cheap and fast.
3. **[ASSUMPTION]** Monthly per-plan AI budget is enforced at the API layer to protect unit economics (doc 04 §12, doc 13).
