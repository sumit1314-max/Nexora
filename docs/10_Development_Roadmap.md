# 10 — Development Roadmap (Phase-wise)
## Nexora AI Memory Pendant

Maps the source docs' 15-phase vision onto an executable, funding-aware delivery plan. Timeline assumes the **lean team** in [12_Team_Structure.md](12_Team_Structure.md). Dates are relative (T0 = funded start).

> **North star sequencing:** prove the *software* second-brain value first (cheap, fast), raise on traction, then invest in custom hardware and high-margin verticals. Every phase has explicit **exit criteria** — you don't start the next phase until they're met.

---

## Phase 0 — Discovery & Planning (Weeks 0–4)

- **Scope:** finalize requirements (this doc set), UX flows + clickable prototype, architecture + ADRs, AI-pipeline spike (capture→STT→extraction→recall on real audio), legal/privacy framework (consent model, jurisdictions), procurement of off-the-shelf BLE pendant + phone-mic fallback.
- **Deliverables:** signed-off PRD/architecture, Figma prototype, working AI spike, privacy/consent policy, project plan, dev environment + CI skeleton.
- **Team:** 1 PM/founder, 1 designer, 1 AI eng, 1 architect/lead (can overlap with founders).
- **Risks:** scope creep (15 phases → discipline required); legal complexity. **Dependencies:** none.
- **Exit criteria:** AI spike demonstrably extracts a task/commitment from a real conversation and recalls it; privacy model legally reviewed; MVP scope frozen.

## Phase 1 — MVP Development (Months 1–5) → *Investor-ready demo*

- **Scope (P0 only):** app-led capture (phone mic + BLE pendant), streaming STT, salience filter, LLM extraction (tasks/commitments/decisions/facts), Memory Engine + vector recall, **AI Assistant + life search**, meeting summaries, commitment report, Memory + Privacy dashboards, consent + recording modes, export/delete, auth + pairing. (PRD modules A1–A3, B1–B3/B7, C1–C2/C4/C7, D1–D3/D6, M1–M6, U1/U3/U6/U7.)
- **Deliverables:** installable iOS+Android app, working pendant pairing, end-to-end "capture → remember → recall" with the **magic moment** (Nexora recalls a forgotten commitment), investor demo script, 500–2,000 design-partner waitlist onboarding.
- **Team:** ~6–8 (see doc 12 minimum team).
- **Timeline:** 4–5 months. **Risks:** STT accuracy in noise, extraction quality, battery/BLE reliability, AI cost. **Dependencies:** Phase 0 spike.
- **Exit criteria:** D1/D7 retention with design partners; assistant answers cited & accurate on golden set; AI cost/active-user within budget; demo reliably reproduces the magic moment.

## Phase 2 — Beta Release (Months 5–10) → *Seed-raise traction*

- **Scope (P1):** diarization (A4), relationship + habit memory, decisions/ideas/entities, productivity score + time/deep-work analytics, goals, habit scoring, **AI diary + coaching**, smart nudging, reactive voice assistant (H1), full analytics dashboards, offline buffer, family/elder **safety pilot** (limited).
- **Deliverables:** public beta, paid tier live, analytics + coaching loop, NPS + cohort retention dashboards, seed-deck metrics.
- **Team:** ~10–14. **Timeline:** ~5 months. **Risks:** coaching usefulness, nudge fatigue, conversion. **Dependencies:** Phase 1 data volume.
- **Exit criteria:** paying users with positive retention cohorts, NPS target met, unit economics trending to LTV/CAC > 3; seed closed (or strong pipeline).

## Phase 3 — Production Release (Months 10–20) → *Series-A / scale + custom hardware v1*

- **Scope (P2):** scale-out (multi-AZ, partitioning, replicas), speaker ID (opt-in), multi-language + translation, location intelligence + activity detection, behavioral/emotional intelligence (opt-in), proactive + emergency voice, **full Safety/GPS/SOS/family (Phase 4 vision)**, SOC 2 readiness, **custom hardware v1** (mic array + Syntiant/Ambiq edge chip + battery; GPS), enterprise foundations (SSO/tenant).
- **Deliverables:** GA product, custom pendant manufacturing pilot, enterprise pilot, compliance attestations underway, 99.9% core / 99.95% safety SLAs.
- **Team:** ~18–30 incl. hardware/firmware + SRE + compliance. **Timeline:** ~10 months. **Risks:** hardware NRE/manufacturing, regulatory (minors/health), reliability at scale. **Dependencies:** funded Series A; Phase 2 PMF.
- **Exit criteria:** stable GA metrics, hardware yield/quality acceptable, safety path meets SLA, first enterprise/family revenue, compliance milestones hit.

## Phase 4 — Optimization & AI Expansion (Months 20–36+) → *Platform*

- **Scope (P3 verticals):** predictive AI + schedule optimization (Phase 7), health/medication + pharmacy (Phase 9), elder care fall/wander (Phase 10), child safety (Phase 11), fraud/scam protection (Phase 12), mental-health/emotional companion (Phase 13), finance + voice payments (Phase 14), knowledge/audio learning (Phase 6), commerce agents (Phase 5), legacy vault (Phase 15), and finally **digital twin** (Phase 8). Self-host STT/LLM/embeddings for unit economics; edge inference for sensitive paths.
- **Sequencing rule:** prioritize verticals by **(retention × margin × regulatory-readiness)** — likely order: **finance/bill reminders → health/medication → elder/child safety → commerce → learning → digital twin.** Each re-enters the privacy/risk gate (doc 03 close, doc 14).
- **Team:** vertical pods on a shared platform. **Exit criteria:** per-vertical: adoption + margin + compliance thresholds before GA.

---

## Roadmap-at-a-glance

```mermaid
gantt
    title Nexora Delivery Roadmap (relative months)
    dateFormat  X
    axisFormat %s
    section Foundation
    Phase 0 Discovery          :0, 1
    Phase 1 MVP (demo)         :1, 4
    Phase 2 Beta (seed)        :5, 5
    section Scale
    Phase 3 Production + HW v1 :10, 10
    section Platform
    Phase 4 Verticals + Twin   :20, 16
```

## Vision-phase → delivery-phase mapping

| Vision phase (source) | Delivered in |
|---|---|
| 1 Memory, 2 Analytics, 3 Coaching | MVP (1) + Beta (2) |
| 4 Safety/GPS/Family | Production (3) |
| 5 Commerce | Phase 4 |
| 6 Learning | Phase 4 |
| 7 Predictive AI | Phase 4 |
| 8 Digital Twin | Phase 4 (last) |
| 9 Health, 10 Elder, 11 Child, 12 Fraud, 13 Mental health, 14 Finance, 15 Legacy | Phase 4 (sequenced by retention×margin×compliance) |

## Cross-phase exit-criteria principle
Each phase must hit **product** (retention/quality), **economic** (unit cost), and **trust** (privacy/compliance) gates before the next begins. This prevents the classic failure of chasing the 15-phase vision before the core loop retains users.
