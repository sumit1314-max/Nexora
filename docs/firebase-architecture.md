# Firebase Implementation Architecture
## NEXORA AI Memory Pendant (MVP)

The *conceptual* architecture lives in blueprint `docs/06_System_Architecture.md`. This document is the **as-built, Firebase-centric** version for the MVP. Diagrams are Mermaid.

---

## 1. Component map

```mermaid
flowchart TB
    subgraph CLIENT["Clients"]
        MOB["Mobile app (Expo/RN)<br/>capture · pairing · recall · chat"]
        WEB["Web dashboard (Next.js)<br/>memory · privacy · admin"]
    end

    subgraph FIREBASE["Firebase (managed)"]
        AUTH["Firebase Auth<br/>(email/OTP/Google + custom-claim RBAC)"]
        FS[("Firestore<br/>users, memories, sessions,<br/>tasks, commitments, consents,<br/>ai_tasks, notifications, audit_logs")]
        RTDB[("Realtime DB<br/>presence, chat, typing,<br/>live transcript")]
        STORE[("Cloud Storage<br/>audio chunks, media")]
        FCM["Cloud Messaging (FCM)"]
    end

    API["API service (Express + firebase-admin)<br/>auth/RBAC · profile · capture · memory ·<br/>assistant proxy · notifications · /metrics"]

    AIO["AI Orchestrator (FastAPI)<br/>Coordinator + Memory + Coaching agents"]

    subgraph PROVIDERS["AI providers (abstracted)"]
        STT["STT: Deepgram / Whisper"]
        LLM["LLM: Claude / OpenAI / OSS"]
        EMB["Embeddings"]
    end

    subgraph OBS["Observability (self-hosted)"]
        PROM["Prometheus"]
        LOKI["Loki"]
        TEMPO["Tempo"]
        GRAF["Grafana"]
    end

    MOB --> AUTH
    WEB --> AUTH
    MOB <--> RTDB
    MOB --> STORE
    MOB --> API
    WEB --> API
    API --> AUTH
    API --> FS
    API --> RTDB
    API --> STORE
    API --> FCM
    API --> AIO
    AIO --> STT
    AIO --> LLM
    AIO --> EMB
    AIO --> FS
    API -. metrics .-> PROM
    AIO -. metrics .-> PROM
    API -. traces .-> TEMPO
    API -. logs .-> LOKI
    PROM --> GRAF
    LOKI --> GRAF
    TEMPO --> GRAF
```

## 2. Capture → memory → recall data flow

```mermaid
flowchart LR
    A["1. Audio (phone mic / pendant)"] --> B["2. VAD + mode/consent check<br/>(client + API)"]
    B -->|denied| X["Discard (no store)"]
    B -->|allowed| C["3. Upload chunk → Cloud Storage<br/>create session/segment"]
    C --> D["4. STT (Deepgram) → segments<br/>(live partials via Realtime DB)"]
    D --> E["5. Salience filter"]
    E -->|noise| Y["Drop / transcript-only"]
    E -->|signal| F["6. LLM extraction (orchestrator)<br/>tasks · commitments · decisions"]
    F --> G["7. Embed + write memories<br/>(Firestore + vector field)"]
    G --> H["8. Recall: assistant query<br/>(KNN + filters → LLM, cited)"]
    H --> I["9. User: search · summary · reminder (FCM)"]
```

## 3. AI orchestration (MVP agents)

```mermaid
flowchart TB
    Q["Assistant query / system trigger"] --> CO["Coordinator<br/>(intent + route)"]
    CO --> G["Guardrails<br/>(tenant scope, PII, citation-required)"]
    G --> MEM["Memory Agent<br/>(KNN recall over Firestore vectors → LLM)"]
    G --> COACH["Coaching Agent (Beta)"]
    MEM --> TOOLS["Tools: memory.search, summarize"]
    TOOLS --> MODELS["Model gateway (Claude/OpenAI/OSS)"]
    MODELS --> OUT["Answer + citations"]
```
> MVP runs Coordinator + Memory Agent. Coaching/other specialist agents are stubs activated in Beta (blueprint doc 06).

## 4. Auth & authorization (two enforcement layers)

```mermaid
sequenceDiagram
    participant C as Client
    participant FB as Firebase Auth
    participant API as API service
    participant FS as Firestore (rules)
    C->>FB: sign in (email/OTP/Google)
    FB-->>C: ID token (with custom claims: role, tenantId)
    C->>API: request + Bearer ID token
    API->>FB: verifyIdToken()
    API->>API: RBAC middleware (role check)
    API->>FS: read/write as Admin SDK (server-trusted)
    Note over FS: Client direct reads also pass through<br/>security rules (defense in depth)
```
- **Roles** set as custom claims by the API (Admin SDK) → mirrored to `users.role`.
- **Two layers:** Firestore/RTDB **security rules** (client-direct access) + API **middleware** (server access). They must stay in sync (single role source = custom claims).

## 5. Deployment (MVP → scale)

```mermaid
flowchart TB
    subgraph MVP["MVP deployment"]
        direction TB
        CF["Firebase Hosting (web) +<br/>Expo (mobile builds)"]
        APIH["API on PaaS (Render/Fly/Cloud Run)"]
        AIOH["AI orchestrator on PaaS/Cloud Run"]
        FBM["Firebase (Auth/Firestore/RTDB/Storage/FCM)"]
        OBSH["Observability (Docker host / small VM)"]
    end
    CF --> APIH --> FBM
    APIH --> AIOH
    AIOH --> FBM
```
- **MVP:** Firebase managed services + two small containerized services (API, orchestrator) on a low-ops PaaS + a single observability host.
- **Scale path:** Cloud Run autoscaling; introduce queue (D7); consider Postgres migration (D1) for unit economics; multi-region + data residency before regulated/EU launch.

## 6. Cross-cutting
- **Privacy/consent** enforced at capture (mode/consent fail-closed) and in security rules (server-only writes for memories/consents/audit).
- **Observability** wired from day one (`/metrics`, structured logs, OTLP traces).
- **Provider abstraction** for STT/LLM/embeddings keeps cost control + self-host path (blueprint doc 04 §12, doc 07 §4).

## 7. Key deviations from blueprint
See [`requirement-deviation-notes.md`](requirement-deviation-notes.md): Firestore+RTDB instead of Postgres+pgvector (D1), Firebase Auth (D2), FCM (D3), env/Firebase-config secrets (D4), self-hosted Grafana stack (D5), Express instead of NestJS (D6), Firebase-event async instead of Kafka (D7).
