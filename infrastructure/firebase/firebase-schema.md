# Firebase Data Model (MVP)
## NEXORA — Firestore + Realtime DB + Storage

Maps the blueprint relational schema (`docs/08_Database_Design.md`) onto Firebase. Firestore holds queryable document data; Realtime DB holds ultra-low-latency chat/presence/live-transcript; Storage holds audio + media. IDs are document IDs (UUID-style). All user-owned docs carry `userId` for security rules + queries. **Provenance is mandatory**: every extracted memory references its `sourceSegmentId`.

> Deviation rationale in [`docs/requirement-deviation-notes.md`](../../docs/requirement-deviation-notes.md) D1.

---

## Firestore collections

### `users/{userId}`
```
userId, email, phone, displayName, locale, timezone,
role (custom-claim mirror), tenantId|null, status, preferences{},
createdAt, updatedAt
```
Client may edit profile fields; `role`/`tenantId`/`status`/`createdAt` are server-only.

### `devices/{deviceId}`
```
userId, serial, model, firmwareVersion, pairingState,
batteryPct, lastSeenAt, createdAt
```

### `sessions/{sessionId}`
```
userId, deviceId|null, startedAt, endedAt,
mode ('full'|'transcript_only'|'no_storage'|'private'),
consentId, locationLabel|null, createdAt
```
Subcollection `sessions/{id}/segments/{segmentId}` (server-written):
```
sessionId, userId, chunkRef (Storage path), speakerLabel,
text, lang, startMs, endMs, confidence, createdAt
```

### `memories/{memoryId}`  *(heart of the system — server-written)*
```
userId, type ('episodic'|'semantic'|'task'|'relationship'|'habit'),
title, body, payload{}, personId|null,
sourceSegmentId (REQUIRED — provenance),
salience, confidence, status ('active'|'superseded'|'archived'|'deleted'),
occurredAt|null, embedding (vector[1024]), createdAt, updatedAt
```
Vector field indexed for KNN recall (see `firestore.indexes.json` fieldOverrides).

### `tasks/{taskId}` / `commitments/{commitmentId}`
```
tasks:       userId, memoryId, title, owner ('user'|'other'|'unassigned'),
             dueAt|null, status ('open'|'done'|'overdue'|'cancelled'), completedAt|null, createdAt
commitments: userId, memoryId, text, promisor, promisee|null, dueAt|null,
             status ('open'|'fulfilled'|'broken'|'cancelled'), evidenceSegmentId|null,
             dueNotifiedAt|null (set once the commitment-due reminder has fired — prevents re-notifying), createdAt
```
User may flip `status`; rows created by the extraction pipeline.

### `consents/{consentId}`  *(append-only, immutable, server-written)*
```
userId, scope ('session'|'person'|'biometric'|'health'|'location'|'sharing'),
subjectPersonId|null, jurisdiction, state ('granted'|'denied'|'revoked'),
evidence{}, grantedAt, revokedAt|null
```

### `ai_tasks/{taskId}`  *(orchestrator job tracking — server-written)*
```
userId, kind ('extraction'|'summary'|'assistant_query'|'embedding'),
status ('queued'|'running'|'done'|'error'), input{}, result{},
latencyMs, costUsd, createdAt, completedAt
```

### `notifications/{notifId}`  *(server-written; user can set readAt)*
```
userId, type ('message'|'ai_task_done'|'commitment_due'|'system'|'admin'),
title, body, data{}, createdAt, readAt|null
```

### `audit_logs/{logId}`  *(append-only, admin-read, server-written)*
```
actorId, actorRole, action, targetUserId, targetResource,
metadata{}, ip, createdAt
```

---

## Realtime Database (low-latency)

```
presence/{uid}                       -> { online: bool, lastActive: ts }
conversations/{conversationId}
  ├─ members/{uid}: true
  ├─ messages/{messageId}: { senderId, text, sentAt, deliveredAt?, readBy{} }
  └─ typing/{uid}: ts
live_transcripts/{sessionId}         -> { userId, partial: string, segments[] }   (during capture)
```

## Cloud Storage

```
audio/{userId}/{sessionId}/{chunkId}.opus      (≤25MB, audio/*; lifecycle TTL ≤7 days)
profile/{userId}/avatar.{ext}                  (≤5MB, image/*)
```

---

## Data lifecycle & privacy (MVP)
- **Audio:** Storage lifecycle rule deletes `audio/**` after 7 days (configurable). Metadata segment docs retained per plan.
- **Erasure:** API erasure flow deletes user docs across collections + Storage prefix + RTDB nodes; logs an `audit_logs` entry. (Crypto-shred of per-user keys is a Production hardening — see deviation D4.)
- **Export:** API assembles a JSON bundle of all user docs + a media manifest.
- **Provenance:** memories without `sourceSegmentId` are rejected by the pipeline (anti-hallucination).

## Notes / open items
- Firestore vector search dimension fixed at 1024 — must match the embedding model in `ai-orchestrator`.
- No FKs in Firestore; referential integrity enforced in the API service + security rules.
- Aggregations (analytics, daily rollups) — Beta; will be materialized docs written by scheduled jobs.
