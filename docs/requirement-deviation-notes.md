# Requirement Deviation Notes (MANDATORY)
## NEXORA AI Memory Pendant — Blueprint vs. MVP Implementation

This file is the single source of truth for **every place the MVP build deviates from the blueprint** (`docs/00`–`15`) or from the original Master Execution Prompt. Per execution policy, requirement changes must never be lost. Keep this file updated whenever a deviation is introduced.

> Context: The blueprint (docs 07/08) recommended PostgreSQL + pgvector + Clerk/Supabase Auth + Grafana Cloud, chosen for an enterprise-scale wearable. For the **MVP** the stakeholder mandated a **Firebase-centric, cost-minimal, fast-to-iterate** stack. These deviations implement that mandate.

---

## D1 — Primary database: PostgreSQL + pgvector → Firebase Firestore (+ Realtime DB)

| | |
|---|---|
| **Original requirement** | PostgreSQL as system of record; `pgvector` for embeddings; JSONB for memory payloads (docs 07 §3, 08). |
| **MVP implementation** | **Firestore** for app/document data (users, memories, sessions, tasks, commitments, consents, analytics). **Realtime Database** for chat presence, typing indicators, delivery/read receipts, and live transcript streaming (ultra-low-latency paths). Hybrid model. |
| **Reason** | Faster MVP setup (no DB ops), generous free tier, real-time sync out of the box, native mobile SDKs, integrated with Auth/FCM. Removes server-side DB hosting cost during validation. |
| **Decision rule applied** | Firestore for queryable document data; Realtime DB for chat-heavy ultra-low-latency presence/messaging (per execution prompt §2.1). |
| **Trade-offs accepted** | Weaker relational integrity (no FKs/joins) — enforced in application + security rules instead. Query model is document-oriented; complex analytics done via aggregation jobs / materialized docs. Vendor lock-in to Google. |
| **Vector recall** | Use **Firestore vector search (KNN, `find_nearest`)** for embedding-based memory recall instead of `pgvector`. If recall quality/scale demands it, revisit a dedicated vector store. |
| **Production recommendation** | At scale (cost/unit-economics or relational needs), migrate the system-of-record to **PostgreSQL + pgvector** per blueprint doc 08, keeping Firebase for real-time/presence and mobile sync. Keep the data-access layer abstracted (repository pattern) so the store is swappable. |

## D2 — Authentication: Clerk/Supabase Auth → Firebase Authentication

| | |
|---|---|
| **Original requirement** | OAuth2/OIDC via managed auth (Clerk/Supabase) or self-hosted Keycloak; MFA; JWT + refresh (docs 07 §10, 09 §2). |
| **MVP implementation** | **Firebase Authentication**: email/password, **phone OTP**, Google login (optional in MVP). Sessions via Firebase ID tokens (auto-refresh in SDKs). **RBAC via Firebase custom claims** (`role`, `tenant_id`) set by the API using the Admin SDK. |
| **Reason** | Native integration with Firestore/Realtime DB security rules + FCM; built-in MFA/phone OTP; zero auth-server to run; free tier covers MVP. |
| **Roles** | Founder/Admin, Manager, Product Owner, Developer, End User, Vendor (per execution prompt) — **plus** pendant-specific Guardian/Family and Trusted Contact (blueprint doc 05) for the safety vertical. Implemented as custom claims; enforced in API middleware + security rules. |
| **Trade-offs** | Authorization logic split between security rules (data layer) and API middleware (app layer) — both must stay in sync. Google identity lock-in. |
| **Production recommendation** | Firebase Auth scales well; revisit only if enterprise SSO/SCIM or full OIDC federation is required (then add Keycloak/WorkOS in front, or migrate). |

## D3 — Push notifications: (generic FCM/APNs) → Firebase Cloud Messaging (FCM)

| | |
|---|---|
| **Original requirement** | Push via FCM/APNs (doc 09 webhooks/push). |
| **MVP implementation** | **FCM is DEFERRED for now** (`FCM_ENABLED=false`, stakeholder decision 2026-06-28). Notifications are **persisted in-app only** (`notifications` collection; clients read `GET /v1/notifications`). The FCM push code path exists and is guarded — flip `FCM_ENABLED=true` (and enable FCM in the Firebase console) to turn on push with no code change. APNs handled transparently by FCM for iOS once enabled. |
| **Reason** | Reduce setup surface for the first runnable build; push is not needed to validate the core capture→recall loop. One SDK for both platforms when enabled; free. |
| **Production recommendation** | Enable FCM; add a server-side notification-preferences + rate-limit layer (stubbed in `services/api` notifications module). |

## D4 — Secret management: paid secret manager (AWS Secrets Manager/Vault) → Firebase config + env vars

| | |
|---|---|
| **Original requirement** | Cloud KMS + secrets vault (doc 07 §10). |
| **MVP implementation** | **Environment variables** (`.env`, gitignored) for local/dev; **Firebase project config** + service-account JSON (gitignored, injected via env) for backend; deployment platform's env-var store for hosted environments. All required secrets documented in `setup-guide.md` and `.env.example` files. |
| **Secrets inventory** | `FIREBASE_SERVICE_ACCOUNT` (JSON), `FIREBASE_PROJECT_ID`, LLM keys (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`), STT key (`DEEPGRAM_API_KEY`), `JWT_*`/session config, OAuth client IDs, external integration keys. |
| **Reason** | No recurring cost; adequate isolation for MVP; simple. |
| **Trade-offs** | No automatic rotation/audit of secrets; service-account JSON must be handled carefully (never committed). |
| **Production recommendation** | Move to **Google Secret Manager** (native to the Firebase/GCP project, low cost) or HashiCorp Vault before handling regulated (health/biometric/payment) data; enable rotation + access audit. |

## D5 — Observability: Grafana Cloud → self-hosted OSS (Grafana + Prometheus + Loki + Tempo)

| | |
|---|---|
| **Original requirement** | OTel → Grafana stack (managed or self-hosted) (doc 07 §9). |
| **MVP implementation** | **Self-hosted OSS only**, via `infrastructure/observability/docker-compose.yml`: **Prometheus** (metrics), **Loki** (logs), **Tempo** (traces), **Grafana** (dashboards). API exposes `/metrics` (prom-client); services emit structured, PII-redacted logs and OTel traces. |
| **Reason** | Zero SaaS cost; full control; sufficient for MVP scale. |
| **Trade-offs** | Self-managed uptime/retention; minimal alerting at MVP. |
| **Production recommendation** | Either keep self-hosted with HA + long-term storage, or move to Grafana Cloud / managed APM when ops headcount is constrained. |

## D6 — Backend language split & AI pipeline

| | |
|---|---|
| **Blueprint** | NestJS (TS) app + Python (FastAPI) AI workers (doc 07 §2/§4). |
| **MVP implementation** | **Express (TS)** API (lighter than NestJS to hand-scaffold for MVP; same modular/clean-architecture intent) + **FastAPI (Python)** `ai-orchestrator` (Coordinator + Memory + Coaching agents; STT/LLM provider-abstracted). |
| **Reason** | Express is faster to stand up for MVP; module boundaries preserve the path to NestJS or service extraction later. |
| **Production recommendation** | Migrate API to NestJS or extract heavy modules to services as scale demands (blueprint doc 06/07). |

## D7 — Async pipeline / queue

| | |
|---|---|
| **Blueprint** | Managed queue (Redis Streams/SQS) → Kafka at scale (doc 07 §5). |
| **MVP implementation** | For MVP, use **Firestore/Realtime DB triggers + Cloud Tasks (or a lightweight in-process queue)** to drive capture→STT→extraction asynchronously, avoiding a separate broker. |
| **Reason** | Fewer moving parts; leverages Firebase event model. |
| **Production recommendation** | Introduce a dedicated queue/stream (Redis/Kafka) when throughput, replay, or multi-consumer needs appear (blueprint doc 06). |

## D8 — Product scope reconciliation (Master Execution Prompt vs. pendant blueprint)

| | |
|---|---|
| **Observation** | The Master Execution Prompt described generic modules (auth, profile, **chat**, AI agents, **vendor onboarding / concierge marketplace**, notifications, admin) and listed a **Vendor** role. The product is the **AI Memory Pendant** (blueprint). |
| **Reconciliation** | The prompt's modules map onto the pendant as the **app platform scaffolding**: *auth* → Firebase Auth/RBAC; *profile* → user profile; *chat* → the **conversational AI Assistant over your memory** (ask your second brain); *AI agents* → Coordinator + Memory + Coaching agents; *notifications* → FCM (reminders, commitment-due, AI-task-done); *admin* → ops dashboard. |
| **Vendor / concierge marketplace** | Treated as **future scope** (blueprint Phase 4 commerce/services). The `Vendor` role and marketplace data model are **not built in MVP**; the role enum reserves it. If a vendor marketplace is actually intended as part of MVP, that is a **product decision** to confirm — flagged here so it is not silently dropped. |
| **Decision needed (open)** | Confirm whether "vendor onboarding / concierge marketplace" is in scope for MVP. Current assumption: **No** (out of MVP). |

## D9 — Audio/media storage: Firebase Cloud Storage → local disk (for now)

| | |
|---|---|
| **Original requirement** | Cloud object storage (Cloudflare R2 / Firebase Storage) for audio chunks + media (blueprint doc 07 §6; schema D1). |
| **MVP implementation** | **Local disk** via a storage abstraction (`services/api/src/lib/storage.ts`, `STORAGE_BACKEND=local`, `LOCAL_STORAGE_DIR`). Audio chunks written under `./.data/audio/{userId}/{sessionId}/{chunkId}.opus`. Erasure deletes the user's local audio dir; a cleanup job enforces the ≤7-day TTL. |
| **Reason** | Stakeholder chose local storage for now; zero cloud-storage setup/cost for the first runnable build. |
| **Trade-offs** | Single-host only (no HA/multi-instance sharing of audio); not suitable for production scale. The abstraction isolates this so call sites don't change. |
| **Production recommendation** | Switch `STORAGE_BACKEND=firebase` (re-enable Cloud Storage) or move to Cloudflare R2 (zero egress, blueprint doc 07 §6) before multi-instance deployment. |

---

### Change log
- 2026-06-28 — Initial deviation notes created (D1–D8) at start of Phase 0 implementation, per stakeholder decision to build the pendant product on a Firebase stack in `D:\sumit\Nexora`.
- 2026-06-28 — D3 updated (FCM **deferred**, in-app notifications only for now) and **D9 added** (audio/media on **local disk** for now), per stakeholder decision.
