# 08 — Database Design
## Nexora AI Memory Pendant

PostgreSQL (+ `pgvector`, JSONB, and PostGIS at Production). This is **[ADDED]** — no schema exists in source. Design goals: strict tenant isolation, full provenance for every memory (anti-hallucination + audit), cheap path to scale via partitioning, and privacy-by-design (short audio TTL, cascade delete, crypto-shred).

> Conventions: all IDs are UUID v7 (time-sortable). All user-owned tables carry `user_id` (+ `tenant_id` for enterprise) and are protected by **Row-Level Security**. Timestamps are `timestamptz` (UTC). Soft-delete via `deleted_at` where recovery matters; hard-delete + crypto-shred for privacy erasure.

---

## 1. Core entities (MVP)

### `users`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| email | citext UNIQUE NOT NULL | |
| phone | text | |
| display_name | text | |
| auth_provider | text | oidc/email |
| tenant_id | uuid FK→tenants NULL | enterprise; null = consumer |
| locale, timezone | text | |
| status | enum(active,suspended,deleted) | |
| created_at, updated_at | timestamptz | |

### `tenants` (enterprise; present from day one to avoid retrofit)
`id PK · name · plan · data_region · sso_config jsonb · created_at`

### `devices`
`id PK · user_id FK · serial · model · firmware_version · pairing_state · battery_pct · last_seen_at · public_key · created_at`
Index: `(user_id)`, `(serial UNIQUE)`.

### `subscriptions`
`id PK · user_id FK · plan enum(free,core,pro,family,enterprise) · status · current_period_end · provider_ref · seats int · created_at`

### `sessions` (a capture session / conversation)
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK | |
| device_id | uuid FK NULL | null = phone-mic capture |
| started_at, ended_at | timestamptz | |
| mode | enum(full,transcript_only,no_storage,private) | recording mode at capture |
| consent_id | uuid FK→consents | governing consent |
| location_label | text NULL | home/office/etc. |
| created_at | timestamptz | |
Indexes: `(user_id, started_at DESC)`. **Partition by month** at scale.

### `audio_chunks`
`id PK · session_id FK · user_id FK · storage_url · duration_ms · sha256 · encrypted bool · expires_at · created_at`
- `expires_at` drives TTL purge (default +7 days). Index `(expires_at)` for the purge job, `(session_id)`.
- **Object payload lives in object storage**, not the DB — row is metadata only.

### `transcript_segments`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| session_id | uuid FK | |
| user_id | uuid FK | |
| chunk_id | uuid FK | provenance |
| speaker_label | text | speaker_0..n |
| person_id | uuid FK→persons NULL | resolved identity (opt-in A5) |
| text | text | |
| lang | text | |
| start_ms, end_ms | int | |
| confidence | real | |
| created_at | timestamptz | |
Indexes: `(session_id, start_ms)`, **full-text** GIN on `text` (keyword search), `(user_id, created_at)`. **Partition by month.**

### `persons` (people the user knows)
`id PK · user_id FK · display_name · voiceprint_ref NULL · sentiment real · created_at`
- `voiceprint_ref` points to a **separate encrypted biometric store**, only if A5 opt-in. Index `(user_id)`.

### `consents`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK | |
| scope | enum(session,person,biometric,health,location,sharing) | |
| subject_person_id | uuid NULL | third-party consent where captured |
| jurisdiction | text | drives two-party rules |
| state | enum(granted,denied,revoked) | |
| evidence | jsonb | how/when captured |
| granted_at, revoked_at | timestamptz | |
**Immutable append** (new row per change); never updated in place. Index `(user_id, scope, state)`.

---

## 2. Memory & intelligence entities

### `memories` (the heart of the system)
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK | RLS |
| type | enum(episodic,semantic,task,relationship,habit,knowledge) | |
| title | text | |
| body | text | |
| payload | jsonb | type-specific structured fields |
| person_id | uuid FK NULL | for relationship memories |
| source_segment_id | uuid FK→transcript_segments | **provenance (required)** |
| salience | real | C7 score |
| confidence | real | |
| status | enum(active,superseded,archived,deleted) | |
| occurred_at | timestamptz NULL | event time (episodic) |
| created_at, updated_at | timestamptz | |
Indexes: `(user_id, type, occurred_at DESC)`, GIN on `payload`, `(source_segment_id)`. **Partition by user_id hash (or month)** at scale.
Constraint: `source_segment_id` NOT NULL for extracted memories (enforces provenance / anti-hallucination).

### `memory_embeddings`
`memory_id PK/FK · user_id FK · embedding vector(1024) · model text · created_at`
- `pgvector` HNSW index `USING hnsw (embedding vector_cosine_ops)` for semantic recall. Filtered by `user_id` (tenant isolation in the query).

### `tasks` (specialization of memory; can also be a view/extension)
`id PK · user_id FK · memory_id FK · title · owner enum(user,other,unassigned) · due_at NULL · status enum(open,done,overdue,cancelled) · completed_at NULL · created_at`
Indexes: `(user_id, status, due_at)`.

### `commitments`
`id PK · user_id FK · memory_id FK · text · promisor · promisee NULL · due_at NULL · status enum(open,fulfilled,broken,cancelled) · evidence_segment_id NULL · created_at`
- `evidence_segment_id` set when later speech confirms fulfillment (auto-close, D6). Index `(user_id, status, due_at)`.

### `relationship_facts`
`id PK · user_id FK · person_id FK · fact text · sentiment real · source_segment_id · created_at`

### `meeting_summaries`
`id PK · session_id FK · user_id FK · summary text · decisions jsonb · action_items jsonb · participants jsonb · created_at`

---

## 3. Analytics, growth & diary

### `daily_analytics`
`id PK · user_id FK · date date · productivity_score int · time_usage jsonb(work/sleep/social/...) · deep_work jsonb · task_stats jsonb · mood_score int NULL · created_at`
Unique `(user_id, date)`. This is a **derived/materialized** rollup (nightly batch).

### `goals`
`id PK · user_id FK · title · type · target jsonb · deadline NULL · progress_pct real · pace real · consistency real · status enum(active,achieved,abandoned) · created_at`

### `habits`
`id PK · user_id FK · name · polarity enum(positive,negative) · score real · evidence_count int · last_observed_at · created_at`

### `diary_entries`
`id PK · user_id FK · date date · highlights jsonb · action_items jsonb · insights jsonb · emotional_notes jsonb · created_at` — unique `(user_id, date)`.

---

## 4. Safety, location, finance (Production+)

### `location_points` (time-series — Timescale hypertable at scale)
`time timestamptz · user_id FK · lat double · lng double · accuracy real · speed real · source enum(gps,wifi,cell)`
Hypertable partitioned by time; index `(user_id, time DESC)`; retention policy (e.g., 90 days raw, downsampled history).

### `geofences`
`id PK · user_id FK · name · geom geography(POLYGON) [PostGIS] · type enum(safe,unsafe) · created_at`

### `safety_events`
`id PK · user_id FK · type enum(sos,fall,wander,geofence_exit,scam,threat) · severity · location geography(POINT) · payload jsonb · acknowledged_by NULL · created_at`
Index `(user_id, created_at DESC)`, `(type, severity)`. **High-availability path.**

### `guardian_links`
`id PK · guardian_user_id FK · dependent_user_id FK · shared_scopes text[] (location,safety,wellness,medication,memory) · status enum(pending,active,revoked) · established_by · legal_basis jsonb · created_at`
Drives the RBAC in doc 05. Index `(guardian_user_id)`, `(dependent_user_id)`.

### `audit_log` (append-only, immutable)
`id PK · actor_id · actor_role · action · target_user_id · target_resource · metadata jsonb · ip · created_at`
Index `(target_user_id, created_at)`, `(actor_id, created_at)`. Write-once; shipped to immutable storage for retention.

### Health/finance (future modules) — outline
- `medications (id, user_id, name, dose, frequency, timing, remaining_count, source_prescription_id)`
- `prescriptions (id, user_id, ocr_payload jsonb, parsed jsonb, image_url)`
- `appointments (id, user_id, type, provider, scheduled_at)`
- `bills (id, user_id, type, amount, due_at, status)`
- `transactions (id, user_id, category, amount, merchant, occurred_at)` — voice-payment records require step-up-auth references.

---

## 5. Indexing & query optimization strategy

- **Hot paths:**
  - Memory recall (RAG): `pgvector` HNSW filtered by `user_id` + optional `type`/time → fast top-k; combine with full-text GIN on `transcript_segments.text` for hybrid retrieval.
  - Task/commitment dashboards: covering composite indexes on `(user_id, status, due_at)`.
  - Timeline views: `(user_id, occurred_at DESC)` / `(user_id, started_at DESC)`.
- **Hybrid search** (vector + keyword + structured filters) is the default for the Assistant; rank-fuse results.
- **Materialized views** for analytics dashboards (refresh nightly) to keep reads cheap.
- **Avoid N+1** via batch loaders; cache hot aggregates (today's score, open commitments) in Redis.

## 6. Partitioning & scaling strategy

| Table | Strategy | Trigger |
|---|---|---|
| `transcript_segments` | Range partition by month + `user_id` consideration | high write volume |
| `memories` | Hash partition by `user_id` (or month range) | growth in row count / vector index size |
| `audio_chunks` | Short TTL → small table; partition by week | purge efficiency |
| `location_points` | Timescale hypertable (time) | Production safety/GPS |
| `safety_events`, `audit_log` | Range by month | retention + compliance |

Path: **vertical scale → read replicas → table partitioning → dedicated ANN index/shard or external vector DB only if `pgvector` saturates.** Object storage holds all media; the DB stays lean.

## 7. Data lifecycle & privacy

| Data class | Default retention | On user delete |
|---|---|---|
| Raw audio (`audio_chunks` + objects) | ≤ 7 days (configurable) | immediate hard delete |
| Transcripts | 90 days (free) / unlimited (paid) | hard delete |
| Structured memories + embeddings | long-lived, user-controlled | hard delete + vector purge |
| Biometric (voiceprints) | only while A5 opt-in active | crypto-shred (destroy key) |
| Location points | 90 days raw → downsample | hard delete |
| Analytics/diary aggregates | retained while account active | delete on account close |
| Audit log | retained per legal requirement | retained (legal), user-anonymized where allowed |

- **Erasure:** per-user data-encryption key in KMS; **crypto-shredding** (destroying the key) renders backups unreadable, satisfying GDPR/DPDP erasure without rewriting immutable backups.
- **Export:** full JSON bundle + media manifest (M4).
- **Cascade:** deleting a memory recomputes dependent habit/analytics aggregates.

## 8. Constraints & validation (DB-level)
- FKs with `ON DELETE CASCADE` where child is meaningless without parent (segments→session), `RESTRICT`/soft handling for audited rows.
- `CHECK` constraints: `salience/confidence ∈ [0,1]`, `productivity_score ∈ [0,100]`, due dates future on insert for new tasks.
- `NOT NULL` provenance on extracted memories.
- Unique constraints: `(user_id, date)` on daily aggregates; `serial` on devices.
- **RLS policies** on every user-owned table: `USING (user_id = current_setting('app.user_id')::uuid)` plus guardian/enterprise policy extensions.

## 9. Assumptions
1. **[ASSUMPTION]** Single primary Postgres is sufficient through Beta; partitioning/replicas introduced in Production.
2. **[ASSUMPTION]** Embedding dimension 1024 (adjust to chosen model).
3. **[ASSUMPTION]** Enterprise multi-tenancy via shared schema + `tenant_id` + RLS (not DB-per-tenant) until a large customer requires isolation.
