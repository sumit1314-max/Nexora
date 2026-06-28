# 07 — Technology Architecture Decisions
## Nexora AI Memory Pendant

Each decision states the **choice → why → alternatives rejected → trade-offs → cost → scaling**. The unifying philosophy: **open-source-first, managed-where-it-saves-ops, one boring database until it hurts, and AI providers chosen for price/quality with a self-host escape hatch.** Everything below is **[ADDED]** — the source docs name only example AI capabilities (Whisper-like STT, LLM) and consumer integrations (Uber/Swiggy/1mg/PhonePe), not a stack.

---

## 0. Guiding principles
1. **Buy/borrow before build** at MVP; build only the differentiator (the memory/extraction intelligence).
2. **Postgres for as long as possible** — relational + JSONB + `pgvector` covers structured data *and* vector search in one system, avoiding a separate vector DB bill and ops burden.
3. **Async-first** so AI latency/outages never block users.
4. **Provider abstraction** for STT/LLM/TTS so we can switch on price/quality and self-host at scale.
5. **Cheapest viable hardware path** — no custom silicon before product-market fit.

---

## 1. Frontend / client

**Choice:** **React Native (Expo)** for one iOS+Android codebase; **Next.js (React)** for the web dashboard; shared TypeScript design system.

- **Why:** one mobile team ships both platforms; huge ecosystem; OTA JS updates (Expo) speed iteration; web reuses React skills/components. Mobile is the primary surface (pairing, capture control, recall, notifications).
- **Rejected:** Native Swift+Kotlin (2× cost, slower for a small team — not justified until deep hardware/sensor work in Production, where we can add native modules); Flutter (fine, but team React/TS reuse with web wins); PWA-only (insufficient for BLE pairing, background capture, push).
- **Trade-offs:** RN background audio + BLE need native modules and careful battery handling — accepted; can drop to native modules where needed.
- **Cost:** open-source; only Apple/Google developer fees (~$124/yr combined).
- **Scaling:** scales as a client; heavy lifting is server-side.

## 2. Backend

**Choice:** **Modular monolith in TypeScript (NestJS)** for app/API services + **Python (FastAPI) workers** for the AI/ML pipeline. Async via a managed **queue**.

- **Why:** TypeScript shares types/models with the RN/Next frontends and moves fast for CRUD/auth/business logic; **Python owns the AI pipeline** (best STT/LLM/ML libraries, Whisper self-hosting, embeddings, evals). A modular monolith keeps MVP ops trivial; workers scale independently for the expensive transcription/extraction load.
- **Rejected:** Microservices from day one (premature complexity + cost for a pre-PMF startup); Go/Rust monolith (raw perf unnecessary; loses Python AI ecosystem and TS sharing); single-language all-Python (weaker for typed API/app layer + frontend sharing).
- **Trade-offs:** two languages = two toolchains — accepted, because the boundary (app vs AI pipeline) is clean and each is best-in-class for its job.
- **Cost:** open-source frameworks; compute only.
- **Scaling:** split modules into services only when a module needs independent scale/deploy (transcription, agents first).

## 3. Database strategy

**Choice:** **PostgreSQL** as the system of record, with **`pgvector`** for embeddings, **JSONB** for flexible memory payloads, **PostGIS** (Production) for geo, and **Redis** for cache/queues/rate-limits. **Object storage (S3-compatible)** for audio. **Time-series** (Timescale/managed) for metrics/location at scale.

- **Why:** one well-understood database covers relational integrity, vector similarity (memory recall), and semi-structured data — **dramatically cheaper and simpler** than running Postgres + a dedicated vector DB (Pinecone/Weaviate) + a document store. `pgvector` is production-proven and supported by the LangMem/agent ecosystem.
- **Rejected:** Pinecone/Weaviate/Milvus (extra bill + ops; unnecessary until >tens of millions of vectors per query path); MongoDB as primary (weaker relational integrity for tasks/commitments/consent/audit); a separate graph DB for relationship memory (model it in Postgres first; revisit only if graph queries dominate).
- **Trade-offs:** at very large vector volumes `pgvector` may need tuning/partitioning or a dedicated ANN index — acceptable; migration path exists.
- **Cost:** managed Postgres from ~$20–60/mo (MVP) scaling with usage; no separate vector-DB SaaS fee early.
- **Scaling:** read replicas → partition large tables (transcripts, memories) by `user_id`/time → introduce dedicated ANN index or shard if needed (doc 08).

## 4. AI / LLM architecture

**Choice (layered, provider-abstracted):**
- **STT:** **Deepgram** (streaming, built-in diarization, ~$0.0043/min batch / ~$0.0077/min streaming) as the managed default for speed-to-market and accuracy; **self-hosted Whisper (large-v3 / faster-whisper)** as the cost escape hatch once volume crosses ~500k min/mo.
- **LLM (reasoning/extraction/coaching):** **Claude (Anthropic)** as primary for quality on extraction, reasoning, and tool use (latest Claude models, e.g. Claude Opus/Sonnet 4.x); **open-source (Llama/Qwen-class) self-hosted** for cheap/bulk/offline tasks and privacy-sensitive inference. Routed via a **model gateway**.
- **Embeddings:** open-source embedding model (self-hostable) to avoid per-token embedding fees at scale; managed option early.
- **Orchestration:** **LangGraph** for stateful multi-agent coordinator/specialist workflows (loops, persistence, the agent design in doc 06); **LangMem-style** episodic/semantic/procedural memory patterns over `pgvector`.
- **TTS (voice assistant):** managed (ElevenLabs/Azure) early; evaluate open-source (Coqui/Piper) for cost as voice usage grows.
- **Guardrails:** a policy layer (PII redaction before external calls, consent checks, citation enforcement, clinical/financial overreach blocks).

- **Why:** managed STT/LLM gets a polished product live fast and cheap at low volume; the **provider abstraction + open-source fallbacks** prevent lock-in and let unit economics improve as we scale (doc 04 §12). LangGraph matches the explicit multi-agent requirement and is the production-readiness leader for stateful agents in 2026.
- **Rejected:** OpenAI-only or single-vendor lock-in (price/availability risk); building bespoke orchestration from scratch (reinventing LangGraph); pure on-device LLM at MVP (today's wearable silicon can't run the needed reasoning — revisit at Production for sensitive paths).
- **Trade-offs:** managed AI is the top variable cost — mitigated by VAD/salience filtering, caching, batch processing, and per-user cost budgets (doc 04, 13).
- **Cost:** dominant variable cost; see doc 13 unit economics.
- **Scaling:** self-host STT/embeddings/secondary LLM at volume; keep premium LLM only for high-value reasoning.

> **Note (Claude usage):** when building the AI layer, default to the latest, most capable Claude models for reasoning/extraction quality, and route cheap/bulk/offline work to self-hosted open models behind the same gateway. Validate model IDs and pricing against the current Anthropic docs at build time.

## 5. Communication / eventing

**Choice:** **Managed queue/stream** — start with **Redis Streams / a managed queue (e.g., SQS-class)**; graduate to **Kafka/Redpanda** at Production scale. **WebSockets** for live transcription to the app; **FCM/APNs** for push; **MQTT or BLE-GATT** for device↔phone.

- **Why:** the pipeline is inherently event-driven; a managed queue is cheap and removes ops. Kafka only when throughput/replay/multi-consumer needs justify it.
- **Rejected:** synchronous REST-only pipeline (couples user latency to AI latency — unacceptable); self-managed Kafka at MVP (heavy ops cost).
- **Cost:** managed queue is low-cost at MVP; Kafka adds cost/ops later but earns it at scale.

## 6. Infrastructure & deployment

**Choice:** **MVP** on a low-ops PaaS (**Render/Railway/Fly.io** or a single managed container service) + **managed Postgres/Redis** + **S3-compatible object storage** (Cloudflare R2 for cheap egress, or AWS S3). **Production** on **managed Kubernetes (EKS/GKE) or ECS**, multi-AZ, with **Terraform IaC**, **GitHub Actions CI/CD**, blue/green deploys.

- **Why:** minimize DevOps headcount pre-funding; pay for managed reliability; keep a clean migration to k8s when scale/residency demands it. **Cloudflare R2** notably has **zero egress fees** — material for an audio-heavy product.
- **Rejected:** k8s from day one (ops overkill for MVP); fully serverless (Lambda) for the whole stack (cold starts + long-running STT/LLM jobs fit containers/workers better, though serverless is fine for spiky endpoints); single-cloud lock-in mindset (use portable, mostly-OSS components).
- **Cost:** see doc 13 (MVP infra ~$300–800/mo excl. AI usage).
- **Scaling:** vertical → horizontal autoscaling → multi-region for residency + safety SLAs.

## 7. Hardware strategy (the pivotal cost decision)

**Choice:** **Do NOT build custom silicon for MVP.** Ship a **companion-app-first** experience that works with (a) the **phone mic**, and (b) an **off-the-shelf / white-label BLE recording pendant** (reference designs from ODMs, or a Syntiant/Ambiq-based dev module). Build **custom hardware (mic array, NPU, GPS, sensors, battery) only at Production/Series-A**, when funded and PMF is proven.

- **Why:** custom wearable hardware is **$1.5M–$4M and 12–24 months** before any user, with brutal battery/thermal/manufacturing risk — and the market just punished hardware-first plays (Humane shutdown; Limitless/Bee absorbed). De-risk by proving the *software* value (the actual moat) first.
- **Edge chips (for later):** **Syntiant NDP100/101** (<150 µW always-on wake-word) and **Ambiq Apollo/Atomiq** (ultra-low-power SoC + NPU) are the leading paths to all-day battery — design the custom device around these.
- **Rejected:** building V2–V5 custom hardware pre-funding (capital + time + risk); ignoring hardware entirely (the vision needs it eventually — but *later*).
- **Trade-offs:** app/off-the-shelf MVP has weaker "wow" hardware and worse far-field audio than a custom array — accepted, because it buys 12+ months and ~$2M of runway and lets us learn what the hardware actually must do.
- **Cost:** MVP hardware cost ≈ procurement of reference units vs. multi-million NRE for custom.

## 8. Testing stack

**Choice:** **Jest/Vitest** (TS unit), **Pytest** (Python/AI), **Playwright** (web E2E), **Detox/Maestro** (mobile E2E), **k6** (load), **OWASP ZAP + dependency scanning** (security), plus a **custom AI-eval harness** (golden datasets for extraction accuracy, hallucination rate, diarization error). CI on GitHub Actions. (Full plan: doc 15.)

- **Why:** standard, open-source, language-matched; AI features need their *own* eval discipline, not just code tests.

## 9. Monitoring stack

**Choice:** **OpenTelemetry** instrumentation → **Grafana stack (Prometheus + Loki + Tempo)** self-hosted/managed, *or* a managed APM (Grafana Cloud/Datadog) if ops budget is tight; **Sentry** for client + server error tracking; **LLM observability** (LangSmith or OSS like Langfuse) for prompt/agent traces, cost, and quality.

- **Why:** OTel avoids vendor lock-in; Grafana OSS is cost-efficient; LLM-specific observability is essential because AI quality/cost is the core operational risk.
- **Rejected:** Datadog-everything at MVP (expensive); no LLM observability (flying blind on the most important and most expensive subsystem).

## 10. Security architecture

**Choice:** **OAuth2/OIDC** (managed auth — e.g., Auth0/Clerk early, or self-hosted Keycloak/Supabase Auth to cut cost) with **MFA**; **JWT** access + rotating refresh; **Postgres RLS** for tenant isolation; **cloud KMS** + **secrets vault** (or cloud secrets manager); **WAF/CDN** (Cloudflare) at the edge; **immutable audit log**; a dedicated **consent engine** in the request path. Target **OWASP ASVS L2 → SOC 2 Type II** as enterprise demand grows.

- **Why:** privacy/security is the product's defining trust requirement (and legal necessity). RLS gives defense-in-depth tenant isolation cheaply; managed auth removes a class of bugs early; consent-in-path enforces the privacy promise.
- **Rejected:** rolling our own auth/crypto (never); standing internal access to user content (break-glass only, doc 05).
- **Cost:** managed auth has a free tier early; self-host (Keycloak/Supabase) when seat costs grow.

---

## 11. Stack summary table

| Concern | MVP choice | Scale/Prod evolution |
|---|---|---|
| Mobile | React Native (Expo) | + native modules for HW/sensors |
| Web | Next.js | same |
| App backend | NestJS (TS) modular monolith | extract services as needed |
| AI pipeline | FastAPI (Python) workers | dedicated agent services |
| DB | Postgres + pgvector + JSONB | replicas → partition → ANN/shard |
| Geo | (n/a) | PostGIS + time-series |
| Cache/queue | Redis (+ managed queue) | Kafka/Redpanda |
| STT | Deepgram | + self-hosted Whisper |
| LLM | Claude (primary) + OSS fallback | self-host OSS for bulk/offline |
| Embeddings | OSS / managed | self-hosted |
| Orchestration | LangGraph + pgvector memory | same, more agents |
| TTS | Managed (ElevenLabs/Azure) | OSS (Piper/Coqui) |
| Object storage | Cloudflare R2 (zero egress) | + cross-region replication |
| Infra | PaaS (Render/Fly) + managed data | Managed k8s, multi-AZ/region, Terraform |
| Auth | Managed (Clerk/Supabase) | Self-host Keycloak if cheaper at scale |
| Observability | OTel + Grafana OSS + Sentry + Langfuse | managed APM if needed |
| Hardware | Phone mic + off-the-shelf BLE pendant | Custom device on Syntiant/Ambiq |

---

### Sources
- [Best Speech-to-Text APIs 2026 — Deepgram](https://deepgram.com/learn/best-speech-to-text-apis-2026)
- [STT APIs 2026: Benchmarks & Pricing — Future AGI](https://futureagi.com/blog/speech-to-text-apis-in-2026-benchmarks-pricing-developer-s-decision-guide/)
- [Best AI Agent Frameworks 2026 — LangChain](https://www.langchain.com/resources/ai-agent-frameworks)
- [Best AI Agent Memory Frameworks 2026 — Atlan](https://atlan.com/know/best-ai-agent-memory-frameworks-2026/)
- [Ambiq ultra-low-power edge AI SoCs (Embedded World 2026)](https://ambiq.com/news/ambiq-showcases-ultra-low-power-edge-ai-socs-and-npu-innovation-at-embedded-world-2026/)
- [Syntiant low-power wake-word (<150µW)](https://www.syntiant.com/news/syntiant-low-power-wake-word-solution-available-for-amazons-alexa-voice-service)
