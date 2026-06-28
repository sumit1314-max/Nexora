# Nexora — AI Memory Pendant
## Enterprise Product Development Blueprint (v1.0)

> **Prepared:** 27 June 2026
> **Source material:** `D:\sumit\Nexora\app_discription01.txt`, `app_discription_extended.txt`, `app_discription_extended2.txt`
> **Status:** Planning / Pre-seed. Engineering-ready + investor-ready.

---

### What this is

This documentation set converts the three raw vision documents for **Nexora — the AI Memory Pendant ("Second Brain Wearable")** into a complete, decision-ready product blueprint. Every recommendation is traceable to the source documents; where the source was silent, **assumptions are flagged explicitly** with reasoning.

The product is an always-on (privacy-gated) AI wearable pendant that captures conversation, converts life into **structured intelligence** (memories, tasks, commitments, habits, emotions), and grows over 15 phases into a safety guardian, health assistant, productivity coach, commerce agent, and ultimately a "digital twin."

### Document map

| # | Document | Audience | Purpose |
|---|----------|----------|---------|
| 01 | [Executive Summary](01_Executive_Summary.md) | Investors, founders | Vision, problem, market, monetization, strategic roadmap |
| 02 | [Product Requirements (PRD)](02_PRD.md) | Product, eng leads | Every feature, categorized, prioritized, MVP/Future |
| 03 | [Functional Requirements](03_Functional_Requirements.md) | Engineers | Module-by-module I/O, workflow, logic, edge cases |
| 04 | [Non-Functional Requirements](04_Non_Functional_Requirements.md) | Engineers, SRE | Measurable performance/security/reliability targets |
| 05 | [Roles & Permission Matrix](05_Roles_Permissions.md) | Eng, security | Personas, RBAC matrix, data visibility |
| 06 | [System Architecture](06_System_Architecture.md) | Architects | All layers + 6 diagrams (HLA, services, AI agents, data flow, deployment, ERD) |
| 07 | [Technology Decisions](07_Technology_Decisions.md) | CTO, architects | Stack choices with rationale, alternatives, trade-offs, cost |
| 08 | [Database Design](08_Database_Design.md) | Backend, data | Schema, keys, indexes, partitioning, lifecycle |
| 09 | [API Design](09_API_Design.md) | Backend, mobile | Endpoints, payloads, auth, errors, rate limits |
| 10 | [Development Roadmap](10_Development_Roadmap.md) | Leadership | Phases 0–4, scope, timeline, team, exit criteria |
| 11 | [MVP Recommendation](11_MVP_Recommendation.md) | Founders, investors | The smallest high-value product + cut list |
| 12 | [Team Structure](12_Team_Structure.md) | Founders | Roles, minimum vs ideal team |
| 13 | [Cost Estimation](13_Cost_Estimation.md) | Founders, investors | Dev + infra cost at 3 scales, savings strategy |
| 14 | [Risk Analysis](14_Risk_Analysis.md) | Leadership | Technical/product/business/ops/security risks + mitigations |
| 15 | [Testing Strategy](15_Testing_Strategy.md) | QA, eng | Full test plan + quality gates per phase |

### How to read this set

- **Investors / non-technical:** Documents 01, 11, 13, 14 (≈ 30 min).
- **Engineering kickoff:** Documents 02 → 03 → 06 → 07 → 08 → 09.
- **Execution planning:** Documents 10 → 12 → 13 → 15.

### The single most important strategic decision

The original vision treats Nexora as **hardware + 15 software phases**. Building custom wearable hardware pre-funding would cost **$1.5M–$4M and 12–24 months** before a single user, and the market has just punished that path (Humane AI Pin shutdown; Limitless and Bee acquired/absorbed in 2025). 

**This blueprint recommends a hardware-light MVP:** ship the *intelligence layer* first as a **companion mobile app + an off-the-shelf BLE recording pendant (white-label/reference design)**, prove memory + coaching value with real users, then raise on traction and invest in custom silicon at Phase 3+. This de-risks the #1 startup killer (capital-intensive hardware before product-market fit) while keeping the full vision intact. See [11_MVP_Recommendation.md](11_MVP_Recommendation.md).

### Top assumptions (full list in each doc)

1. **Primary launch market = India**, with US as a fast-follow (source docs reference ₹ payments, Indian integrations like 1mg/Swiggy/PhonePe). Privacy/legal posture is built for India DPDP + GDPR + US two-party-consent states from day one.
2. **MVP is app-led, hardware-light.** Custom pendant silicon is Phase 3+.
3. **Cloud-first AI** with a clear edge-AI migration path; budget favors managed/open-source.
4. **B2C subscription + hardware** is the primary model; B2B/enterprise and elder/child care are high-margin expansions.
5. Target buyer for MVP = **knowledge workers, founders, students** (highest willingness to pay, lowest legal sensitivity vs. recording minors/patients).

### Source-coverage note

The three documents are **vision/idea documents**, not specifications. They are rich on *what* and *why* but silent on *how* (no schemas, APIs, SLAs, auth model, or non-functional targets). This blueprint supplies all of that. Every such addition is marked **[ASSUMPTION]** or **[ADDED]** in-line.
