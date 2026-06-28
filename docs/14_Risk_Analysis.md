# 14 — Risk Analysis
## Nexora AI Memory Pendant

Risk rating = **Impact × Probability**. Levels: 🔴 Critical · 🟠 High · 🟡 Medium · 🟢 Low. Each risk has an owner-able mitigation. The two existential risks for this product are **privacy/legal** and **AI cost/quality** — they get the most attention.

---

## 1. Technical risks

| # | Risk | Impact | Prob | Level | Mitigation |
|---|---|---|---|---|---|
| T1 | **AI extraction quality** (wrong/missed tasks & commitments) erodes trust | High | High | 🔴 | Golden-set evals in CI; provenance-required (no answer without citation); confidence thresholds + one-tap user confirm; continuous prompt/model tuning |
| T2 | **STT accuracy in noisy/far-field/accented audio** | High | High | 🔴 | Best-in-class managed STT (Deepgram) + keyterm prompting; multilingual model for Hindi/English code-switching; mic-array hardware later; flag low-confidence |
| T3 | **AI hallucination** in recall/coaching | High | Med | 🟠 | Citations mandatory; "no_matching_memory" instead of fabrication; guardrail layer; never clinical/financial claims |
| T4 | **Battery/thermal/BLE reliability** (custom HW) | High | Med | 🟠 | Hardware-light MVP defers risk; design custom device on ultra-low-power chips (Syntiant/Ambiq); thermal cap <41°C; offline buffer |
| T5 | **Diarization errors** (who said what) misattribute commitments | Med | High | 🟠 | Overlap-aware diarization; generic labels at MVP; identity opt-in only; user can correct |
| T6 | **Scale/latency** of async pipeline | Med | Med | 🟡 | Queue buffering, autoscaling, partitioning, load tests (k6), provider fallback |
| T7 | **Vendor lock-in / provider outage** (STT/LLM) | Med | Med | 🟡 | Provider abstraction + self-host fallback (Whisper/OSS LLM); circuit breakers |

## 2. Product risks

| # | Risk | Impact | Prob | Level | Mitigation |
|---|---|---|---|---|---|
| P1 | **"Noise over signal"** — too much captured, too little useful | High | High | 🔴 | Salience filter (C7) as a first-class feature; surface only high-confidence items; ruthless MVP focus on the commitment use-case |
| P2 | **Scope explosion** (chasing 15 phases) starves the core | High | High | 🔴 | Phase-gated roadmap (doc 10); MVP = one use-case (doc 11); exit criteria before next phase |
| P3 | **Weak retention / no daily habit** | High | Med | 🟠 | Engineer the "magic moment" (recalled commitment) early; proactive nudges in Beta; measure D7/D30 cohorts |
| P4 | **"Creepy/intrusive" perception** kills adoption | High | Med | 🟠 | Privacy-as-product (visible LED, mute, modes, delete); clear value framing; consent UX |
| P5 | **Hardware "wow" gap** at MVP (phone-first) | Med | Med | 🟡 | Sell the intelligence, not the metal; show HW roadmap; design-partner pendants |

## 3. Business risks

| # | Risk | Impact | Prob | Level | Mitigation |
|---|---|---|---|---|---|
| B1 | **Big-tech competition** (Meta/Amazon own Limitless/Bee) | High | High | 🔴 | Differentiate on privacy-first + emerging-market localization + verticals the giants abandoned (EU/India); move fast in the vacated lane |
| B2 | **Unit economics underwater** (AI cost > ARPU) | High | Med | 🟠 | Filtering + self-hosting + per-plan AI budgets; price to cover (doc 13); target cost <30% ARPU |
| B3 | **Funding gap** before PMF | High | Med | 🟠 | Cheap hardware-light MVP extends runway; milestone-based raises; equity-for-salary early |
| B4 | **Low willingness to pay** for "memory" | Med | Med | 🟡 | Beachhead = high-WTP professionals; quantify saved time/kept commitments; family/enterprise plans |
| B5 | **Category fatigue** after Humane/Limitless stumbles | Med | Med | 🟡 | Lead with proven utility + privacy, not hype; under-promise hardware, over-deliver software |

## 4. Operational risks

| # | Risk | Impact | Prob | Level | Mitigation |
|---|---|---|---|---|---|
| O1 | **Key-person dependency** (AI engineer) | High | Med | 🟠 | Document prompts/evals/ADRs; pair on critical systems; hire second AI eng in Beta |
| O2 | **Safety-path reliability** (SOS must not fail) | High (life) | Low | 🟠 | Separate high-availability tier (99.95%), redundant alerting, chaos/DR drills |
| O3 | **Support load** from privacy/data requests | Med | Med | 🟡 | Self-serve export/delete; clear privacy center; templated workflows |
| O4 | **On-call / incident maturity** at scale | Med | Med | 🟡 | SRE pod at Production, runbooks, SLO burn alerts |

## 5. Security risks

| # | Risk | Impact | Prob | Level | Mitigation |
|---|---|---|---|---|---|
| S1 | **Data breach of intimate life data** (catastrophic) | Critical | Med | 🔴 | E2E/at-rest encryption, per-user keys, RLS tenant isolation, least-privilege + break-glass, pen-tests, SOC 2 path, crypto-shred erasure |
| S2 | **Biometric (voiceprint) liability** (BIPA-style suits) | High | Med | 🟠 | Opt-in only, separate encrypted store, explicit written consent, shortest retention, defer speaker-ID to Production |
| S3 | **Account takeover** | High | Med | 🟠 | MFA, rotating tokens, anomaly detection, step-up auth for sensitive/money actions |
| S4 | **Insider/staff misuse** of user content | High | Low | 🟠 | No standing content access; break-glass dual-approval, fully audited, user-visible |

## 6. Legal / regulatory risks (existential — broken out)

| # | Risk | Impact | Prob | Level | Mitigation |
|---|---|---|---|---|---|
| L1 | **Two-party-consent / wearable recording laws** (e.g., CA **SB 1130**, BIPA; 12+ US states) | Critical | High | 🔴 | Jurisdiction-aware consent state machine; visible recording indicator + modes; bystander redaction; region feature-gating; legal counsel from day one |
| L2 | **DPDP (India) / GDPR (EU)** data-subject rights & residency | High | High | 🔴 | Privacy-by-design, region data pinning, export/erasure (crypto-shred), DPO, consent logs — the same posture that lets us serve markets Meta/Limitless abandoned |
| L3 | **HIPAA / medical claims** (health module) | High | Med | 🟠 | Triage is advisory non-diagnostic; HIPAA-ready posture gated; legal review before health GA |
| L4 | **Minors' data** (child vertical: COPPA-style + DPDP parental consent) | High | Med | 🟠 | Verifiable parental consent; strict data minimization; legal gate before child GA |
| L5 | **Recording third parties without consent** | High | High | 🔴 | Same as L1; default to wearer-only value; explicit consent capture for identified others |

## 7. Top-5 risk heat map

```mermaid
quadrantChart
    title Risk heat map (top risks)
    x-axis "Low probability" --> "High probability"
    y-axis "Low impact" --> "High impact"
    quadrant-1 "Manage closely"
    quadrant-2 "Critical - mitigate now"
    quadrant-3 "Monitor"
    quadrant-4 "Contingency plan"
    "L1 Consent laws": [0.85, 0.95]
    "S1 Data breach": [0.5, 0.97]
    "T1 Extraction quality": [0.8, 0.85]
    "P2 Scope explosion": [0.85, 0.8]
    "B1 Big-tech competition": [0.8, 0.82]
    "B2 Unit economics": [0.55, 0.8]
```

## 8. The three risks that decide success
1. **Legal/privacy (L1/L2/L5/S1):** get the consent + encryption + erasure model right from day one — it's both the floor and the moat.
2. **AI quality + cost (T1/T2/B2):** evals + provenance for quality; filtering + self-hosting for cost.
3. **Focus (P1/P2):** resist the 15-phase gravity; win the commitment use-case first.

## 9. Assumptions
1. **[ASSUMPTION]** Launch markets chosen partly *for* favorable/clear consent regimes; high-risk jurisdictions feature-gated.
2. **[ASSUMPTION]** Health/child/biometric features are deferred precisely because their regulatory risk is highest — sequencing is a risk-mitigation, not just a roadmap, decision.
