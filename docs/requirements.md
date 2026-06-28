# Requirements (Frozen MVP Scope)
## NEXORA AI Memory Pendant

Derived from blueprint docs `02_PRD.md` and `11_MVP_Recommendation.md`, adapted to the Firebase MVP stack. This is the **scope contract** for Phase 0 + Phase 1. Anything not listed here is out of MVP.

---

## 1. MVP scope (build now)

### Core loop — "never forget a commitment"
- **Capture** audio via phone mic (MVP) / paired BLE pendant — push-to-talk + optional continuous, with VAD.
- **Transcribe** (streaming STT) → store transcript segments.
- **Salience filter** — keep only meaningful segments (cost + signal control).
- **Extract** tasks, commitments, decisions, and key facts (LLM, with provenance to source segment).
- **Memory Engine** — store episodic / semantic / task memory + embeddings (Firestore + vector search).
- **AI Assistant (chat)** — natural-language query over memory with **cited answers** ("what did I promise?", "what did X say about pricing?").
- **Meeting summaries** — summary + decisions + action items per session.

### Platform
- **Auth** — Firebase Auth (email/password, phone OTP, Google optional); RBAC via custom claims.
- **User profile** — personal profile CRUD (name, email, phone, locale, timezone, preferences).
- **Notifications** — FCM (new message, AI task done, commitment-due reminder, system alert).
- **Privacy & consent** — recording modes (full / transcript-only / no-storage / private), consent capture, encryption in transit + at rest, **export** and **delete (erasure)**.
- **Dashboards** — Memory dashboard (search + timeline), Privacy center, Pendant/device management, minimal Admin dashboard (user mgmt + AI-task logs).
- **Observability** — `/metrics`, structured logs, traces wired to self-hosted Grafana/Prometheus/Loki/Tempo.

### Roles (MVP)
End User (wearer), Admin/Founder, Developer (internal), Manager, Product Owner. *(Guardian/Family, Trusted Contact, Vendor reserved for future.)*

## 2. Non-MVP scope (postponed — see blueprint)

- Custom pendant hardware (mic array, NPU, GPS, sensors, battery) → Production (blueprint doc 11).
- Speaker **identification** / voiceprints (legally sensitive) → Production.
- Diarization beyond generic speaker labels → Beta.
- Productivity score, deep-work analytics, habit/goal tracking, AI diary, coaching, smart nudging → Beta.
- Proactive/emergency voice output, multi-language/translation → Beta/Production.
- Safety/GPS/SOS/geofencing, family/guardian dashboards → Production.
- Health/medication, elder care, child safety, fraud protection, finance/voice-payments, learning, legacy, digital twin → Phase 4.
- **Vendor onboarding / concierge marketplace** → future (decision open, see deviation note D8).

## 3. Risk list (MVP-specific; full register in blueprint doc 14)

| # | Risk | Level | Mitigation |
|---|---|---|---|
| R1 | Extraction quality on real/noisy audio | High | Golden-set evals; provenance-required (no answer without citation); confidence + one-tap confirm |
| R2 | AI cost > budget | High | VAD + salience filter before STT/LLM; per-plan budgets; caching |
| R3 | Hallucination in recall | High | Mandatory citations; "no_matching_memory" instead of fabrication |
| R4 | Privacy/consent (recording laws, DPDP/GDPR) | Critical | Consent-first fail-closed; recording modes; export/delete; region awareness |
| R5 | Firebase lock-in / data-model limits | Medium | Repository pattern abstracts the store; documented Postgres migration path (D1) |
| R6 | Security rules ↔ API authz drift | Medium | Single role source (custom claims); tests for both layers |
| R7 | Scope creep (15-phase vision) | High | This frozen scope; exit criteria before next phase |

## 4. Success criteria (Phase 1 exit)

- Commitment-extraction recall ≥ 0.9 on golden set; hallucination ≈ 0 (every answer cited or "no match").
- End-to-end magic moment: capture → recall a forgotten commitment, reproducible.
- Consent fail-closed proven; export + delete verified.
- p95 assistant latency < 8 s; core uptime stable in staging.
- Auth + RBAC enforced at both security-rules and API layers; metrics visible in Grafana.

## 5. Assumptions
1. Primary capture surface for MVP is the **mobile app (phone mic)**; BLE pendant is an optional accessory.
2. Cloud AI (Deepgram + Claude) for MVP; provider-abstracted for later self-hosting.
3. Single Firebase project, single region to start; region pinning for compliance added before EU/regulated launch.
4. Vendor/marketplace is **out** of MVP unless explicitly confirmed (D8).
