# 04 — Non-Functional Requirements (NFRs)
## Nexora AI Memory Pendant

The source documents specify almost no measurable targets. All values below are **[ADDED]** as engineering-grade defaults appropriate for an AI wearable handling sensitive personal data, tuned for a cost-constrained MVP that can scale. Targets are split by stage where it matters.

---

## 1. Performance & latency

| Metric | MVP target | Production target |
|---|---|---|
| Live transcription latency (partial) | < 2 s | < 800 ms |
| Final transcript persisted | < 10 s after speech | < 4 s |
| Memory extraction (task/commitment) end-to-end | < 60 s (async) | < 20 s |
| Assistant query response (D1/D2) | < 4 s p50 / < 8 s p95 | < 2 s p50 / < 5 s p95 |
| App cold start | < 3 s | < 1.5 s |
| Dashboard load | < 2 s | < 1 s |
| Voice nudge delivery (H) after trigger | < 5 s | < 2 s |
| SOS trigger → guardian alert (Prod) | — | < 10 s end-to-end |

## 2. Scalability

- **Stateless services** behind a load balancer; horizontal autoscaling on CPU/queue depth.
- **Async pipeline** (queue-based) for capture→STT→extraction so ingestion spikes never block users.
- Targets: MVP **1k users**; Beta **10k**; Production **100k → 1M** with the same architecture (managed Postgres + queue + object storage scale vertically then shard/partition — see doc 08).
- **Per-user data growth assumption:** ~2–4 hrs captured speech/day → ~5–15 MB audio/day (Opus) + ~50–150 KB transcript/day. Plan storage and STT cost against this (doc 13).

## 3. Reliability & availability

| Aspect | Target |
|---|---|
| Core API uptime | 99.5% (MVP) → 99.9% (Prod) |
| SOS / safety path uptime (Prod) | 99.95% (life-safety critical) |
| Data durability (object + DB) | ≥ 99.999999999% (managed storage SLAs) |
| Zero data loss on capture | Local device/app buffer + at-least-once upload with idempotency |

- **Graceful degradation:** if STT/LLM provider is down → queue and retry; assistant degrades to keyword search; app works read-only on cached data.

## 4. Security

- **Encryption:** TLS 1.3 in transit; AES-256 at rest; per-user data-encryption keys via managed KMS; secrets in a vault, never in code.
- **AuthN/Z:** OAuth2/OIDC, MFA, short-lived JWT access + rotating refresh tokens; device-pairing tokens; strict tenant isolation (row-level security in Postgres).
- **Biometric data (voiceprints, emotion):** explicit opt-in, separate encrypted store, shortest viable retention, never used to train shared models without consent.
- **Audit:** immutable audit log for consent changes, exports, deletes, admin/guardian access.
- **Standards path:** OWASP ASVS L2 for MVP; SOC 2 Type II readiness by Production; ISO 27001 as enterprise demand appears.

## 5. Privacy (product-defining NFR)

- **Data minimization:** discard non-salient audio (C7); purge raw audio ≤ 7 days by default.
- **User sovereignty:** export + hard-delete within 24 h of request; deletion cascades to vectors, aggregates, backups (crypto-shredding of keys).
- **Consent-first capture:** fail-closed on consent ambiguity; region-aware (two-party consent, DPDP, GDPR).
- **Bystander protection:** option to redact/exclude unenrolled voices.

## 6. Fault tolerance

- No single point of failure in the request path (multi-AZ managed services).
- Idempotent ingestion (dedupe by chunk hash) so retries are safe.
- Circuit breakers + provider fallback (Deepgram ↔ self-hosted Whisper; primary LLM ↔ secondary).
- Outbox pattern for dual writes (DB + vector store) to prevent partial state.

## 7. Observability (monitoring + logging)

- **Metrics:** RED (rate/errors/duration) per service; pipeline lag; STT/LLM cost-per-user; queue depth; battery/connectivity telemetry from devices.
- **Logging:** structured JSON logs, correlation IDs across capture→extraction→query; **PII-redacted** logs (never log transcript content at INFO).
- **Tracing:** distributed tracing across the async pipeline.
- **Alerting:** SLO burn-rate alerts; cost-anomaly alerts (AI spend is the top variable cost); safety-path alerts page on-call.
- **AI quality monitoring:** sample-based eval of extraction accuracy, hallucination rate, diarization error rate.

## 8. Backup & recovery

| Item | Policy |
|---|---|
| Database | Automated daily snapshots + PITR (point-in-time recovery, 7–30 days) |
| Object storage | Versioning + cross-region replication (Prod) |
| RPO | ≤ 5 min (Prod) / ≤ 24 h (MVP) |
| RTO | ≤ 1 h (Prod) / ≤ 8 h (MVP) |
| DR drills | Quarterly restore test (Prod) |

## 9. Maintainability & quality

- Modular service boundaries matching PRD modules; clear API contracts (doc 09).
- IaC (Terraform) for reproducible infra; CI/CD with automated tests + security scans.
- Code coverage ≥ 70% on core logic; all PRs reviewed; trunk-based with feature flags.
- Documented runbooks for on-call; ADRs for major decisions.

## 10. Device / hardware NFRs

| Metric | Target |
|---|---|
| Wearable comfort | < 40 g, 12–16 h continuous wear |
| Battery life | 12–24 h active; wake-word standby measured in days (Syntiant-class <150 µW) |
| Charging | USB-C fast charge to 80% < 45 min; optional wireless |
| Water resistance | IP54+ (splash/sweat) |
| BLE range | ≥ 10 m to phone; auto-reconnect |
| Offline buffer | ≥ 2 h capture without phone/internet |
| OTA firmware | Signed, resumable, rollback-safe |
| Thermal | Skin-contact surface < 41 °C (a top reason past wearables failed) |

## 11. Accessibility & localization

- WCAG 2.1 AA for app/web.
- Multi-language UI + STT (English + Hindi priority; expandable).
- Voice-first UX for low-vision/elderly users.

## 12. Cost-efficiency (NFR, given budget constraint)

- **AI spend is the dominant variable cost** — enforce: VAD/salience filtering before STT, caching of LLM results, batch vs streaming where latency allows, per-user cost budgets + alerts.
- Open-source/self-host migration path for STT (Whisper) and memory (pgvector) once volume crosses break-even (~500k STT min/mo).
- Target unit economics: AI + infra cost per active user **< 30% of subscription price** at Production.
