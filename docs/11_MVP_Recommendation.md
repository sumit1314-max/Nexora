# 11 — MVP Recommendation (Critical)
## Nexora AI Memory Pendant

This is the most important strategic section. The source vision is a 15-phase, 5-products-in-one platform. **Trying to build that is how this product dies.** The MVP must do *one thing* extraordinarily well, cheaply, and fast — and make an investor feel the future in 90 seconds.

---

## 1. The MVP thesis

> **Nexora MVP = "The second brain that never forgets a commitment."** An app + a simple pendant (or just your phone) that listens to your conversations, and lets you ask *"what did I promise, what did they say, what do I need to do?"* — and get an accurate, cited answer.

We deliberately ship the **intelligence layer first, hardware-light.** The moat is the memory/extraction/recall AI — not the metal. Custom hardware is Phase 3.

**Why this works:**
- It's the **core value** of every source document, stripped to its essence (Modules A–D + M).
- It's **demonstrable in one sentence and one demo.**
- It's **cheap** to build (no silicon, open-source-first stack).
- It produces the **"magic moment"** that sells: *Nexora reminds you of a promise you'd genuinely forgotten.*

---

## 2. MVP scope — what's IN (and why)

| In MVP | Module | Why it's mandatory |
|---|---|---|
| Audio capture (phone mic + off-the-shelf BLE pendant) | A1/A2 | The input. No capture, no product. |
| Streaming STT | A3 | Speech → text is the substrate. |
| Salience filter | C7 | Controls cost + "signal over noise" (the #1 UX failure to avoid). |
| Task / commitment / decision extraction + date parsing | C1/C2/C3/C4 | **This is the differentiator** vs. a dumb recorder. |
| Memory Engine (episodic/semantic/task) + vector recall | B1/B2/B3/B7 | The "second brain." |
| AI Assistant + life search + **cited answers** | D1/D2/D6 | The magic moment + anti-hallucination trust. |
| Meeting summaries | D3 | Instant, obvious utility ("save hours"). |
| Consent, recording modes, encryption, export/delete | M1–M6 | Non-negotiable trust + legal floor; also a marketing weapon. |
| Auth, device pairing, Memory + Privacy dashboards | U1/U3/U6/U7 | Minimum shell to use it. |

## 3. What's OUT of MVP (postponed) — and why it's safe to cut

| Cut from MVP | Deferred to | Why safe to delay |
|---|---|---|
| Custom hardware (mic array, NPU, battery, GPS, sensors) | Production (Ph3) | $1.5–4M + 12–24 mo; prove software value first. Phone mic + ref pendant is enough to validate. |
| Speaker **identification** (voiceprints) | Production | Legally sensitive (BIPA/DPDP); diarization-only ("Speaker 1/2") is enough at MVP. |
| Emotional / behavioral intelligence | Production | High complexity, high sensitivity, low must-have for the core loop. |
| Productivity score, deep-work, full analytics | Beta | Valuable but secondary to "never forget a commitment." |
| AI diary, coaching, nudging | Beta | Powerful retention drivers — but Beta, once there's data to coach on. |
| Proactive voice / speaker output | Beta/Prod | Needs hardware speaker; reactive text first. |
| Safety/GPS/SOS, elder, child, health, finance, commerce, learning, digital twin (Phases 4–15) | Prod/Phase 4 | Each is a separate product with its own regulatory load. Reuse the MVP platform later. |
| Multi-language/translation | Production | English + Hindi text is enough to validate. |

## 4. What to simplify temporarily (not cut, just lighten)

- **Hardware → phone-first.** App captures via phone mic; pendant is an optional accessory. Validates the software with near-zero hardware risk.
- **Edge AI → cloud.** No on-device inference yet; cloud STT/LLM. Migrate to edge for cost/privacy at scale.
- **Multi-agent backend → 2 agents.** Coordinator + Memory Agent + a light Coaching Agent. The other six specialist agents are stubs.
- **Diarization → "good enough."** Label speakers generically; identity later.
- **Analytics → counts, not scores.** "12 open commitments, 3 overdue" beats a fragile 0–100 score at MVP.

## 5. Mandatory vs postponed — decision table

| Question | Answer |
|---|---|
| **Which features are mandatory for MVP?** | Capture → STT → salience → task/commitment extraction → memory → cited recall → meeting summary → consent/privacy → minimal app shell. |
| **Which should be postponed?** | Custom hardware, speaker ID, emotion AI, full analytics/coaching, all Phase 4–15 verticals, voice output, multilanguage, multi-agent expansion. |
| **Which give maximum investor appeal?** | (1) The **cited recall demo** ("what did Priya say about pricing?"). (2) The **forgotten-commitment magic moment.** (3) **Privacy-first positioning** in a market the incumbents just abandoned. (4) The **platform story** (one substrate → many verticals) shown as roadmap, not built. |
| **What can be simplified temporarily?** | Hardware (phone-first), AI (cloud-only, 2 agents), analytics (counts), diarization (generic). |

## 6. Prioritization logic (how cuts were decided)

Each candidate feature scored on five axes from the brief — **speed of dev, cost, demo quality, business impact, validation speed.** MVP = features that are **high demo-impact AND high validation AND low cost/time.** Hardware and verticals score terribly on cost/time/validation-speed at this stage, so they're out regardless of long-term value.

```mermaid
quadrantChart
    title Feature prioritization (MVP lens)
    x-axis "Low effort/cost" --> "High effort/cost"
    y-axis "Low impact/validation" --> "High impact/validation"
    quadrant-1 "MVP now"
    quadrant-2 "Quick wins"
    quadrant-3 "Skip"
    quadrant-4 "Big bets (later)"
    "Cited recall": [0.35, 0.95]
    "Commitment tracking": [0.3, 0.9]
    "Meeting summaries": [0.3, 0.8]
    "Privacy/consent": [0.4, 0.85]
    "Productivity score": [0.5, 0.55]
    "Coaching/diary": [0.55, 0.7]
    "Emotion AI": [0.8, 0.5]
    "Custom hardware": [0.95, 0.7]
    "Safety/GPS": [0.8, 0.65]
    "Digital twin": [0.95, 0.6]
```

## 7. The investor demo (90 seconds)

1. Wear pendant / open app. Have a normal 2-minute conversation ("…I'll send you the proposal Friday, and can you book the venue?").
2. Later, ask Nexora: **"What did I commit to today?"** → it lists the proposal (due Fri) and the venue ask, **each citing the moment it was said.**
3. Ask: **"What did [name] say about pricing?"** → exact, cited recall.
4. Show the **privacy center** (mute, modes, one-tap delete/export). 
5. One slide: the **15-phase platform vision** as the upside.

That sequence demonstrates vision, core value, market validation, and trust — the four things this MVP must prove — in under two minutes.

## 8. Success metrics for the MVP

- **Activation:** % of users who hit the magic moment (a recalled commitment) in week 1.
- **Retention:** D1/D7/D30; target D7 ≥ 30% for design partners.
- **Recall quality:** cited-answer accuracy ≥ 90% on golden set; hallucination rate ≈ 0 (no answer without citation).
- **Unit cost:** AI + infra per active user within budget (doc 13).
- **Qualitative:** users say "I can't go back" — the data-moat signal.
