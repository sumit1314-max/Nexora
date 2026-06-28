# 12 — Team Structure Recommendation
## Nexora AI Memory Pendant

Two configurations: a **lean MVP team** (build the investor-ready demo on a startup budget) and the **ideal Production team** (scale + custom hardware + verticals). Roles can be combined when people are senior/generalist — founders typically wear several hats early.

---

## 1. Minimum MVP team (6–8 people)

| Role | Count | Responsibilities |
|---|---|---|
| **Founder / Product lead** | 1 | Vision, PRD, prioritization, fundraising, design-partner relationships |
| **AI/ML engineer** | 1–2 | STT integration, extraction prompts/schema, RAG + memory, agent orchestration, evals, AI cost control. **The most critical hire.** |
| **Backend engineer** | 1 | API, async pipeline, Postgres/pgvector, consent engine, auth, billing |
| **Mobile engineer (RN)** | 1 | iOS+Android app, BLE pairing, capture, dashboards, offline buffer |
| **Full-stack / web + frontend** | 1 | Web dashboard, design-system, app support |
| **Product designer (UX/UI)** | 1 | Flows, prototype, the demo experience, privacy UX |
| **(Fractional) Hardware/firmware advisor** | 0.5 | Off-the-shelf pendant selection + BLE integration (contract, not FTE) |
| **(Fractional) Legal/privacy counsel** | 0.5 | Consent model, DPDP/GDPR, jurisdiction strategy (contract) |

- **Collaboration model:** one squad, weekly demo cadence, trunk-based dev + feature flags, async-first docs. PM/founder owns the backlog; AI eng owns quality evals.
- **Why this size:** small enough to stay cheap and fast, complete enough to ship the full MVP loop (capture→remember→recall) on iOS+Android+web.

## 2. Beta team (10–14)

Add: **+1 AI/ML** (analytics, coaching, diarization), **+1 backend** (scale, safety pilot), **+1 mobile/full-stack**, **+1 QA/automation**, **+1 data/analytics** (cohorts, retention, AI quality), **+0.5 DevOps**, **+0.5 growth/PMM**.

## 3. Ideal Production team (18–30)

```mermaid
flowchart TB
    CEO["CEO / Founder"] --> CTO["CTO / VP Eng"]
    CEO --> CPO["Head of Product"]
    CEO --> COMP["Legal / Privacy / Compliance"]
    CTO --> AIP["AI Platform Pod"]
    CTO --> APP["App/Backend Pod"]
    CTO --> HW["Hardware/Firmware Pod"]
    CTO --> SRE["SRE / Platform / Security"]
    CTO --> DATA["Data / ML Eval"]
    CPO --> DES["Design"]
    CPO --> PM["Product Managers"]
    CEO --> GTM["Growth / GTM / Support"]
```

| Pod | Roles |
|---|---|
| **AI Platform** | 3–5: agents, RAG, self-hosted STT/LLM, evals, AI cost/perf |
| **App/Backend** | 4–6: API, services, mobile, web |
| **Hardware/Firmware** | 3–5: device design, mic array, edge chip (Syntiant/Ambiq), GPS/sensors, manufacturing/ODM mgmt |
| **SRE/Platform/Security** | 2–3: infra, IaC, on-call, SOC 2, security |
| **Data/ML Eval** | 1–2: quality, analytics, experimentation |
| **Design** | 1–2 | 
| **Product** | 2–3 PMs (core, safety, health) |
| **Legal/Compliance** | 1–2: DPDP/GDPR/HIPAA, minors, biometrics |
| **Growth/GTM/Support** | 2–4 |

## 4. Role dependencies & critical path

- **AI/ML engineer is the linchpin** of MVP — extraction quality + cost control determine whether the product feels magical and whether unit economics work.
- **Designer early** — the demo *is* the product at fundraising stage.
- **Hardware stays fractional until funded** — matches the hardware-light MVP strategy (doc 07/11); a full hardware pod only spins up at Production.
- **Legal is not optional even at MVP** — the consent/recording model must be right from day one given the regulatory climate (doc 14).

## 5. Hiring sequence

1. AI/ML engineer (or technical co-founder) →
2. Mobile engineer + Product designer →
3. Backend engineer →
4. Full-stack/web →
5. (Beta) QA, data, DevOps, growth →
6. (Production) Hardware pod, SRE, compliance, PMs.

## 6. Outsourcing / leverage strategy (cost discipline)
- **Contract, don't hire**, for: hardware/firmware (until Production), legal/privacy, security audit, manufacturing/ODM.
- **Buy, don't build**, for: auth, STT, TTS, payments, maps, push, observability — until scale justifies self-hosting.
- Keep **AI quality + memory engine + privacy/consent in-house** — that's the moat.
