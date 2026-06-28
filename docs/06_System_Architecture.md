# 06 — System Architecture
## Nexora AI Memory Pendant

This document defines the end-to-end architecture across all required layers and provides the six requested diagrams (rendered in [Mermaid](https://mermaid.js.org) — viewable in GitHub, VS Code, Obsidian, etc.). The architecture is **event-driven and async at its core** because the capture→understand→remember pipeline must absorb spikes, tolerate provider outages, and control AI cost.

---

## 1. Architectural layers

| Layer | Responsibility | Key components |
|---|---|---|
| **Client** | Capture, pairing, UX, offline buffer | Pendant firmware, mobile app (iOS/Android), web dashboard, guardian app |
| **Edge** | On-device wake-word, VAD, encryption, (later) local inference | NPU/DSP, on-device models |
| **API / Application** | Auth, request handling, orchestration | API Gateway, BFF, app services |
| **Service** | Domain logic per module | Capture, Transcription, Memory, Assistant, Analytics, Coaching, Safety, Billing services |
| **AI Orchestration** | Multi-agent reasoning + routing | Coordinator + specialist agents, prompt/guardrail layer, model gateway |
| **Communication / Eventing** | Async pipeline, pub/sub | Message queue, event bus, notification fan-out |
| **Integration** | External services | STT, LLM, TTS, maps, payments, commerce, pharmacy, push |
| **Data / Storage** | Persistence | Relational DB, vector store, cache, object storage, time-series |
| **Security** | Cross-cutting | KMS, secrets vault, consent engine, RBAC/RLS, audit |
| **Monitoring** | Cross-cutting | Metrics, logs, traces, AI-quality evals, alerting |

> **Cost-driven principle:** start as a **modular monolith** (single deployable, internal module boundaries) + a few async workers — *not* microservices. Split into services only where scale/independent-deploy demands it (transcription workers, AI agents). This keeps MVP cheap and fast while preserving the path to services (doc 07).

---

## 2. High-Level Architecture (HLA)

```mermaid
flowchart TB
    subgraph CLIENT["Client Layer"]
        PEND["Pendant Device<br/>(mic array, wake-word,<br/>VAD, mute, LED, BLE)"]
        APP["Mobile App<br/>(iOS / Android)"]
        WEB["Web Dashboard"]
        GAPP["Guardian / Family App"]
    end

    subgraph EDGE["Edge Processing"]
        WW["Wake-word + VAD"]
        ENC["On-device encryption"]
    end

    GW["API Gateway<br/>(auth, rate-limit, TLS)"]

    subgraph APPLICATION["Application / Service Layer"]
        CAP["Capture Service"]
        TRX["Transcription Service"]
        MEM["Memory Service"]
        ASST["Assistant / Search"]
        ANL["Analytics & Coaching"]
        SAFE["Safety & Location"]
        BILL["Billing / Accounts"]
    end

    BUS[("Event Bus / Queue")]

    subgraph AIORCH["AI Orchestration Layer"]
        COORD["Coordinator Agent"]
        AGENTS["Specialist Agents<br/>(Memory, Health, Safety,<br/>Commerce, Finance, Coach)"]
        MGW["Model Gateway + Guardrails"]
    end

    subgraph DATA["Data Layer"]
        PG[("PostgreSQL<br/>+ pgvector")]
        OBJ[("Object Storage<br/>(audio)")]
        CACHE[("Redis Cache")]
        TS[("Time-series<br/>(metrics/location)")]
    end

    subgraph INTEG["Integration Layer"]
        STT["STT (Deepgram/Whisper)"]
        LLM["LLM (Claude / OSS)"]
        TTS["TTS"]
        EXT["Maps · Payments · Commerce ·<br/>Pharmacy · Push"]
    end

    PEND --> EDGE --> APP
    APP --> GW
    WEB --> GW
    GAPP --> GW
    GW --> CAP & TRX & MEM & ASST & ANL & SAFE & BILL
    CAP --> BUS
    TRX --> BUS
    BUS --> MEM
    BUS --> ANL
    ASST --> COORD
    ANL --> COORD
    SAFE --> COORD
    COORD --> AGENTS --> MGW
    MGW --> LLM
    TRX --> STT
    ASST --> TTS
    AGENTS --> EXT
    CAP --> OBJ
    MEM --> PG
    ASST --> PG
    MEM --> CACHE
    SAFE --> TS
    MGW --> CACHE
```

---

## 3. Internal Service Architecture (service-to-service)

```mermaid
flowchart LR
    GW["API Gateway / BFF"]

    subgraph CORE["Core Services (modular monolith at MVP)"]
        AUTH["Auth & Identity"]
        CAP["Capture"]
        MEM["Memory Engine"]
        ASST["Assistant/Search"]
        ANL["Analytics/Coaching"]
        CONSENT["Consent & Privacy Engine"]
        BILL["Billing"]
    end

    subgraph WORKERS["Async Workers (separate scaling)"]
        TRXW["Transcription Worker"]
        EXTW["Extraction Worker (LLM)"]
        EMBW["Embedding Worker"]
        DIGW["Diary/Analytics Batch"]
        NOTW["Notification Worker"]
    end

    Q[("Message Queue<br/>(topics: capture, transcript,<br/>memory, analytics, notify)")]

    GW --> AUTH --> CONSENT
    GW --> CAP --> Q
    Q --> TRXW --> Q
    Q --> EXTW --> MEM
    MEM --> EMBW
    Q --> DIGW --> ANL
    Q --> NOTW
    ASST --> MEM
    ANL --> MEM
    BILL --> AUTH
    CONSENT -. gates .-> CAP
    CONSENT -. gates .-> MEM
```

**Key contracts**
- **Capture → Queue:** `AudioChunkCaptured` event (encrypted ref + metadata).
- **Transcription Worker → Queue:** `TranscriptFinalized`.
- **Extraction Worker → Memory:** `MemoryItemsExtracted` (tasks/commitments/etc., each with provenance).
- **Consent Engine** is consulted *before* capture persists and *before* extraction runs (fail-closed).

---

## 4. AI Agent Workflow (multi-agent orchestration)

The source docs (doc 3 §"Multi-Agent AI Backend") explicitly call for specialist agents with a coordinator. This is the AI orchestration design.

```mermaid
flowchart TB
    IN["User input / system trigger<br/>(query, nudge, action)"]
    COORD["Coordinator Agent<br/>(intent classify + route + plan)"]
    GUARD["Guardrail & Policy Layer<br/>(PII, consent, safety, hallucination checks)"]

    subgraph SPECIALISTS["Specialist Agents"]
        MEMA["Memory Agent<br/>(RAG over memories)"]
        COACH["Coaching Agent"]
        SAFEA["Safety/Guardian Agent"]
        HEALTHA["Health Agent"]
        COMA["Commerce Agent"]
        FINA["Finance Agent"]
        LEARNA["Learning Agent"]
    end

    TOOLS["Tool / Function Layer<br/>(memory search, calendar, maps,<br/>payments, pharmacy, web)"]
    MODELS["Model Gateway<br/>(Claude / OSS LLM, fallback)"]
    OUT["Response (text + optional speech)<br/>with cited sources"]

    IN --> COORD --> GUARD
    GUARD --> MEMA & COACH & SAFEA & HEALTHA & COMA & FINA & LEARNA
    MEMA --> TOOLS
    COACH --> TOOLS
    SAFEA --> TOOLS
    HEALTHA --> TOOLS
    COMA --> TOOLS
    FINA --> TOOLS
    LEARNA --> TOOLS
    TOOLS --> MODELS
    MODELS --> GUARD
    GUARD --> OUT
```

**Rules**
- **Coordinator** classifies intent and routes to exactly the agent(s) needed (most queries → Memory Agent only; cost discipline).
- **Guardrail layer** runs on both input and output: enforce tenant isolation, redact PII for external tools, block clinical/financial overreach, require source citations (anti-hallucination).
- **MVP scope:** only **Coordinator + Memory Agent + Coaching Agent**. Other agents are stubs activated per phase.
- Agents are **tool-using** (function calling), not free-form — every external action goes through an audited tool with explicit scopes.

---

## 5. Data Flow Diagram (capture → intelligence → recall)

```mermaid
flowchart LR
    A["1. Speech captured<br/>(pendant/app)"] --> B["2. VAD + wake gate<br/>(edge)"]
    B --> C["3. Encrypt + chunk"]
    C --> D{"Consent &<br/>mode check"}
    D -->|denied| X["Discard (no store)"]
    D -->|allowed| E["4. Upload + queue"]
    E --> F["5. STT transcription"]
    F --> G["6. Diarization /<br/>speaker label"]
    G --> H["7. Salience filter"]
    H -->|noise| Y["Drop / raw-only per mode"]
    H -->|signal| I["8. LLM extraction<br/>(tasks, commitments,<br/>decisions, emotions)"]
    I --> J["9. Embed + store<br/>(Postgres + pgvector)"]
    J --> K["10. Aggregate<br/>(habits, analytics, diary)"]
    K --> L["11. Recall / coaching<br/>(RAG + agents)"]
    L --> M["12. User: search,<br/>summary, nudge, voice"]
    A -. raw audio .-> OBJ[("Object storage<br/>(≤7-day TTL)")]
```

**Data classes & destinations**
- **Raw audio** → object storage, short TTL, encrypted, purged early.
- **Transcripts** → Postgres, retention per plan.
- **Structured memory + embeddings** → Postgres + pgvector (long-lived, user-deletable).
- **Aggregates/metrics/location** → time-series.
- **Every structured item keeps a provenance link** back to its source segment.

---

## 6. Deployment Architecture

```mermaid
flowchart TB
    subgraph USERS["Users"]
        U1["Mobile / Web / Pendant"]
    end

    CDN["CDN + WAF<br/>(TLS, DDoS, edge cache)"]

    subgraph CLOUD["Cloud (single region MVP → multi-region Prod)"]
        LB["Load Balancer / API Gateway"]
        subgraph COMPUTE["Container Platform (managed k8s / PaaS)"]
            APPSVC["App services<br/>(autoscaled)"]
            WRK["Async workers<br/>(autoscaled by queue depth)"]
            AGT["AI agent service"]
        end
        subgraph MANAGED["Managed Data Services"]
            PGM[("Managed PostgreSQL<br/>+ pgvector, multi-AZ, PITR")]
            REDIS[("Managed Redis")]
            QUE[("Managed Queue/Kafka")]
            S3[("Object Storage<br/>versioned, replicated")]
            TSDB[("Time-series DB")]
        end
        KMS["KMS + Secrets Vault"]
        OBS["Observability stack<br/>(metrics/logs/traces)"]
    end

    subgraph EXT["External Providers"]
        DG["Deepgram / Whisper-host"]
        LLMP["Claude / OSS LLM"]
        TTSP["TTS"]
        PUSH["Push (FCM/APNs)"]
        PAY["Payments / Maps / Pharmacy"]
    end

    U1 --> CDN --> LB --> APPSVC
    APPSVC --> QUE --> WRK
    WRK --> AGT
    APPSVC --> PGM & REDIS & S3 & TSDB
    WRK --> PGM & S3
    AGT --> LLMP
    WRK --> DG
    AGT --> TTSP & PAY
    APPSVC --> PUSH
    APPSVC --> KMS
    COMPUTE --> OBS
```

**Deployment posture by stage**
- **MVP:** single region, managed PaaS (e.g., Render/Railway/Fly or a single managed-k8s/ECS), managed Postgres+Redis+queue, object storage. Minimize ops headcount.
- **Production:** multi-AZ, autoscaling, multi-region for safety paths + data residency (India + EU pinning), blue/green deploys, IaC (Terraform).
- **Data residency:** region-pin user data to comply with DPDP/GDPR; safety/SOS path gets highest availability tier.

---

## 7. Database Relationship Diagram (ERD)

```mermaid
erDiagram
    USER ||--o{ DEVICE : owns
    USER ||--o{ SESSION : has
    USER ||--o{ MEMORY : has
    USER ||--o{ CONSENT : grants
    USER ||--o{ GOAL : sets
    USER ||--o{ HABIT : exhibits
    USER ||--o{ DAILY_ANALYTICS : generates
    USER ||--o{ DIARY_ENTRY : writes
    USER ||--o{ GUARDIAN_LINK : participates
    USER ||--o{ SUBSCRIPTION : holds

    SESSION ||--o{ AUDIO_CHUNK : contains
    AUDIO_CHUNK ||--o{ TRANSCRIPT_SEGMENT : produces
    TRANSCRIPT_SEGMENT ||--o{ MEMORY : extracts
    SESSION ||--o{ MEETING_SUMMARY : summarized_as

    MEMORY ||--o{ MEMORY_EMBEDDING : indexed_by
    MEMORY }o--o| PERSON : about
    PERSON ||--o{ RELATIONSHIP_FACT : has
    USER ||--o{ PERSON : knows

    MEMORY ||--o{ TASK : may_be
    TASK ||--o{ COMMITMENT : may_be

    USER ||--o{ LOCATION_POINT : emits
    USER ||--o{ GEOFENCE : defines
    USER ||--o{ SAFETY_EVENT : triggers

    GUARDIAN_LINK }o--|| USER : guardian
    GUARDIAN_LINK }o--|| USER : dependent
```

> Full attributes, keys, indexes, partitioning, and lifecycle are in [08_Database_Design.md](08_Database_Design.md).

---

## 8. Cross-cutting: Security & Monitoring layers

- **Security layer** wraps every request: TLS at edge (WAF/CDN) → gateway auth (OIDC/JWT) → consent engine gate → app-layer authz + Postgres RLS → KMS-encrypted data → immutable audit. Voiceprint/emotion data lives in a separately-encrypted store with its own retention.
- **Monitoring layer** spans every service: metrics + structured (PII-redacted) logs + distributed traces with correlation IDs threaded through the async pipeline, plus AI-quality evals (extraction accuracy, hallucination rate, DER) and cost-anomaly alerts.

## 9. Why this architecture fits the constraints

| Constraint | How the architecture satisfies it |
|---|---|
| **Low cost (MVP)** | Modular monolith + managed services + open-source-first; only workers/agents split out |
| **Scalable** | Async event pipeline + stateless services + autoscaling + partition-ready data model |
| **Reliable** | Queue buffering, idempotency, provider fallback, multi-AZ managed data |
| **Secure/Private** | Consent engine in request path, RLS, KMS, short audio TTL, audited access |
| **AI-cost control** | VAD + salience filter before STT/LLM, caching, coordinator routing, cost alerts |
| **Vision-ready** | Agent + tool layer lets each future vertical (health/safety/commerce) plug in without re-architecting |
