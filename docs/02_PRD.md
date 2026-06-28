# 02 — Product Requirements Document (PRD)
## Nexora AI Memory Pendant

This PRD extracts **every feature** named across the three source documents, merges duplicates, resolves overlaps, and assigns priority, complexity, dependencies, and release stage.

### Legend
- **Priority:** P0 (MVP-critical) · P1 (Beta) · P2 (Production) · P3 (Future/Vision)
- **Complexity:** S (small) · M (medium) · L (large) · XL (very large / multi-quarter)
- **Release:** MVP · Beta · Prod · Future
- **Type:** SW (software/cloud) · HW (hardware) · AI (model/agent) · INT (integration)

> **De-duplication notes:** Privacy controls, the multi-agent backend, battery intelligence, and legal compliance appear scattered across all three docs and as "must-add" items in doc 3 — they are consolidated here into **Module M (Privacy/Trust)** and treated as P0 cross-cutting concerns, not optional features. Memory types appear in doc 1 §5 and are unified in **Module B**.

---

## Module overview

| Module | Name | Theme | Earliest release |
|--------|------|-------|------------------|
| A | Capture & Transcription | Audio → text | MVP |
| B | Memory Engine | Structured memory store + recall | MVP |
| C | Semantic Understanding | Extract tasks/commitments/decisions | MVP |
| D | AI Assistant & Search | Query your life | MVP |
| E | Productivity & Life Analytics | Scores, time, deep work | Beta |
| F | Personal Growth & Coaching | Goals, habits, AI coaching, diary | Beta |
| G | Behavioral & Emotional Intelligence | Mood, stress, social, decisions | Beta/Prod |
| H | Voice Assistant (proactive speech) | Pendant speaks/nudges | Beta |
| I | Safety, GPS & Family | Location, geofence, SOS, family dashboard | Prod |
| J | Voice Commerce & Services | Cabs, food, discovery, shopping | Future |
| K | Knowledge & Audio Learning | Read-aloud, tutoring, learning graph | Future |
| L | Predictive & Autonomous AI | Prediction, schedule optimization | Future |
| M | Privacy, Trust & Compliance | Consent, encryption, legal (cross-cutting) | MVP |
| N | Health, Medical & Wellness | Medication, vitals, triage | Future |
| O | Elder Care & Assisted Living | Fall/wander detection, wellness | Future |
| P | Child Intelligence & Parenting | School safety, stranger/bully detection | Future |
| Q | Security & Fraud Protection | Scam-call, voice auth, threat detection | Future |
| R | Finance & Money Assistant | Bills, spending, voice payments | Future |
| S | Memory Preservation & Legacy | Life archive, legacy vault | Future |
| T | Digital Twin / AI Companion | Personality model, AI clone | Future |
| U | Dashboards & App Shell | Mobile/web UI, accounts, settings | MVP |
| V | Hardware Platform | Pendant device, sensors, connectivity | MVP→Prod |

---

## Module A — Capture & Transcription

| Feature | Description | User value | Business value | Pri | Cx | Dep | Release |
|---|---|---|---|---|---|---|---|
| A1 Audio capture engine | Multi-mic capture w/ voice-activity detection, noise filtering | Hands-free, passive capture | Core data source | P0 | L | V | MVP |
| A2 Wake-word / push-to-talk | On-device wake word + manual record | Control & battery saving | Privacy + power | P0 | M | V | MVP |
| A3 Real-time STT | Streaming speech→text, multi-language | Instant transcript | Core | P0 | M | A1 | MVP |
| A4 Speaker diarization | "Who said what" labeling | Attribute commitments | Differentiator | P1 | L | A3 | Beta |
| A5 Speaker identification | Recognize known voices (consented) | Personalized memory | Moat (sensitive) | P2 | L | A4,M | Prod |
| A6 Multi-language + translation | Real-time translation Hindi↔EN etc. | Travel/business | Expansion | P2 | L | A3 | Prod |
| A7 Offline transcription buffer | Capture w/o internet, sync later | Reliability | Trust | P1 | M | V | Beta |

## Module B — Memory Engine

| Feature | Description | User value | Pri | Cx | Dep | Release |
|---|---|---|---|---|---|---|
| B1 Episodic memory | Time-stamped events ("met manager 11am") | "What happened when" | P0 | M | C | MVP |
| B2 Semantic memory | Durable facts ("client prefers weekly reports") | Knows your world | P0 | M | C | MVP |
| B3 Task memory | Todos extracted from speech | Nothing forgotten | P0 | M | C | MVP |
| B4 Relationship memory | Per-person facts/preferences | Better relationships | P1 | L | A5 | Beta |
| B5 Habit memory | Behavior patterns over time | Self-awareness | P1 | L | E | Beta |
| B6 Knowledge memory | Learned content from books/notes | Retain learning | P3 | L | K | Future |
| B7 Memory lifecycle | Retention tiers, decay, archive, delete | Control + cost | P0 | M | M | MVP |

## Module C — Semantic Understanding

| Feature | Description | User value | Pri | Cx | Dep | Release |
|---|---|---|---|---|---|---|
| C1 Task/action-item extraction | Detect todos from conversation | Auto to-do list | P0 | M | A3 | MVP |
| C2 Commitment tracking | "I'll send it tomorrow" → tracked promise + follow-up | Keep your word | P0 | M | C1 | MVP |
| C3 Decision extraction | Capture decisions made | Decision log | P1 | M | A3 | Beta |
| C4 Deadline/date parsing | Resolve "Friday", "tomorrow" to dates | Reminders work | P0 | S | C1 | MVP |
| C5 Idea & risk capture | Flag ideas, risks raised | Idea vault | P1 | M | A3 | Beta |
| C6 Topic/entity tagging | People, projects, places | Searchability | P1 | M | A3 | Beta |
| C7 Noise filtering / salience | Decide what's worth keeping | Signal over noise | P0 | L | A3 | MVP |

## Module D — AI Assistant & Life Search

| Feature | Description | User value | Pri | Cx | Dep | Release |
|---|---|---|---|---|---|---|
| D1 Natural-language memory query | "What did I do yesterday?" "What did boss say Monday?" | Instant recall | P0 | M | B | MVP |
| D2 Life search engine | "Show all discussions about AI startup" | Searchable life | P0 | M | B | MVP |
| D3 Meeting summaries | Auto summary + decisions + action items | Save hours | P0 | M | C | MVP |
| D4 Memory recall by person | "What did Priya say about pricing?" | Relationship recall | P1 | M | B4 | Beta |
| D5 Weekly/period summaries | "Summarize this week" | Reflection | P1 | M | E | Beta |
| D6 Commitment/promise report | "What promises did I make?" | Accountability | P0 | S | C2 | MVP |

## Module E — Productivity & Life Analytics

| Feature | Description | User value | Pri | Cx | Dep | Release |
|---|---|---|---|---|---|---|
| E1 Productivity Score (0–100) | Daily score from focus/tasks/goals | Single KPI for life | P1 | M | C | Beta |
| E2 Time-usage tracking | Work/sleep/social/commute/waste breakdown | See where time goes | P1 | L | A,I | Beta |
| E3 Deep-work detection | Uninterrupted focus sessions + distractions | Improve focus | P1 | M | E2 | Beta |
| E4 Task analytics | Created/completed/pending/overdue | Execution clarity | P1 | S | B3 | Beta |
| E5 Location intelligence | Productivity by place (home/office/gym) | Optimize environment | P2 | M | I | Prod |
| E6 Activity detection | Meeting/coding/reading/driving/eating | Context | P2 | L | A,sensors | Prod |

## Module F — Personal Growth & Coaching

| Feature | Description | User value | Pri | Cx | Dep | Release |
|---|---|---|---|---|---|---|
| F1 Goal tracking | Set goals; track progress %, speed, consistency | Achieve goals | P1 | M | E | Beta |
| F2 Habit scoring | Score positive/negative habits | Build good habits | P1 | M | B5 | Beta |
| F3 Skill-growth tracking | Time spent learning per skill | Visible growth | P2 | M | E2 | Prod |
| F4 AI Diary (Second-Brain Ledger) | Daily highlights, action items, insights | Effortless journal | P1 | M | C,E | Beta |
| F5 AI Coaching | Daily advice: productivity/career/health/comms | Personal coach | P1 | L | E,G | Beta |
| F6 Smart nudging | Context-aware suggestions ("today's top priority") | Right thing, right time | P1 | M | H,L | Beta |

## Module G — Behavioral & Emotional Intelligence

| Feature | Description | User value | Pri | Cx | Dep | Release |
|---|---|---|---|---|---|---|
| G1 Emotional pattern detection | Stress/anger/anxiety/happiness from tone/speed/words | Self-awareness | P2 | XL | A3 | Prod |
| G2 Social intelligence | Interrupts, listening quality, comms effectiveness | Better communicator | P2 | L | A4 | Prod |
| G3 Decision-quality review | Good/bad/repeated decisions | Learn from history | P2 | L | C3 | Prod |
| G4 Mood journal + trends | Daily mood log + trend graph | Mental-health insight | P2 | M | G1 | Prod |

## Module H — Proactive Voice Assistant

| Feature | Description | User value | Pri | Cx | Dep | Release |
|---|---|---|---|---|---|---|
| H1 Reactive voice answers | Answer queries via speaker/earbud | Hands-free | P1 | M | D,V | Beta |
| H2 Proactive nudges (speech) | "Your focus is dropping", "3 pending commitments" | Timely intervention | P2 | M | F6 | Prod |
| H3 Emergency/alert speech | Urgent spoken alerts | Safety | P2 | M | I | Prod |
| H4 Whisper / private modes | Public / earbud / Bluetooth output modes | Discreet | P2 | M | V | Prod |

## Module I — Safety, GPS & Family (Phase 4)

| Feature | Description | User value | Pri | Cx | Dep | Release |
|---|---|---|---|---|---|---|
| I1 Real-time GPS tracking | Live map, route history, speed, timeline | Peace of mind | P2 | L | V(GPS) | Prod |
| I2 Geofencing | Safe zones + enter/exit alerts | Child/elder safety | P2 | M | I1 | Prod |
| I3 SOS / emergency | Voice/triple-tap/panic/fall trigger → location+record+alert+call | Life-saving | P2 | L | V,I1 | Prod |
| I4 Voice messaging | Send/receive voice notes ("tell Dad I'm coming") | Family comms | P2 | M | V | Prod |
| I5 Family dashboard | Location, battery, alerts, safety score | Guardian view | P2 | M | I1 | Prod |

## Module J — Voice Commerce & Services (Phase 5)

| Feature | Description | Pri | Cx | Dep | Release |
|---|---|---|---|---|---|
| J1 Cab booking | "Book cab to office" via Uber/Ola | P3 | L | INT | Future |
| J2 Food ordering | Order/reorder via Swiggy/Zomato w/ preferences | P3 | L | INT | Future |
| J3 Nearby discovery | "Nearest hospital/ATM/pharmacy open now" | P3 | M | INT | Future |
| J4 Online search assistant | Web search + summarize + speak | P3 | M | D | Future |
| J5 Smart purchases | Buy/auto-reorder products, price tracking | P3 | L | INT | Future |

## Module K — Knowledge & Audio Learning (Phase 6)

| Feature | Description | Pri | Cx | Dep | Release |
|---|---|---|---|---|---|
| K1 AI book reading (TTS) | Read PDFs/books aloud; normal/fast/story/podcast | P3 | M | V | Future |
| K2 Knowledge compression | Extract key concepts/insights to memory | P3 | L | B6 | Future |
| K3 Learned-content memory | "Save this concept/chapter" → learning graph | P3 | M | B6 | Future |
| K4 Interactive learning | "Explain ch.2", "quiz me" — AI tutor | P3 | L | D | Future |
| K5 Personalized learning path | Track knowledge, weak/strong areas, revision schedule | P3 | L | K3 | Future |

## Module L — Predictive & Autonomous AI (Phase 7)

| Feature | Description | Pri | Cx | Dep | Release |
|---|---|---|---|---|---|
| L1 Predictive reminders | "You usually call mother on Sunday" | P3 | L | B5 | Future |
| L2 Intent prediction | Anticipate need (traffic→leave early; meeting→notes) | P3 | XL | E,L1 | Future |
| L3 Schedule optimization | Optimize meetings/breaks/deep-work | P3 | L | E | Future |
| L4 Behavioral prediction | Burnout/stress/sleep/productivity-drop early warning | P3 | XL | G | Future |

## Module M — Privacy, Trust & Compliance (CROSS-CUTTING, P0)

| Feature | Description | Pri | Cx | Dep | Release |
|---|---|---|---|---|---|
| M1 Consent system | Per-session/per-person consent capture & logging | P0 | L | — | MVP |
| M2 Hardware mute switch + recording LED | Physical privacy guarantees | P0 | M | V | MVP |
| M3 End-to-end encryption | At rest + in transit; user-held keys where possible | P0 | L | — | MVP |
| M4 Data ownership controls | Export anytime, delete anytime, retention modes | P0 | M | B7 | MVP |
| M5 Recording modes | Full / transcription-only / no-storage / private | P0 | M | A | MVP |
| M6 Legal compliance layer | GDPR, India DPDP, HIPAA-ready, two-party-consent handling | P0 | L | — | MVP |
| M7 Edge processing option | Sensitive inference on-device | P2 | XL | V | Prod |

## Module N–T — Vertical Expansions (Future / Vision) — summary

> Full feature lists exist in source docs; summarized here as **P3 / Future** epics. Each reuses Modules A–D + M.

- **N — Health & Wellness:** medication reminders (N1), prescription understanding (N2), refill assistant + pharmacy integration (N3), appointment management (N4), symptom triage (N5, non-diagnostic), vital monitoring via sensors (N6).
- **O — Elder Care:** fall detection (O1), wandering detection (O2), daily wellness check (O3), loneliness detection (O4).
- **P — Child Intelligence:** school safety mode (P1), stranger-danger detection (P2), bullying detection (P3), child learning mode (P4).
- **Q — Security & Fraud:** scam-call detection (Q1), voice authentication (Q2), threat/violence detection (Q3).
- **R — Finance:** bill reminders (R1), spending analysis (R2), voice payments via UPI/PhonePe/Paytm (R3).
- **S — Legacy:** life archive (S1), legacy vault / future messages (S2).
- **T — Digital Twin:** digital personality model (T1), AI clone / draft replies in user tone (T2), long-term life intelligence (T3).

## Module U — Dashboards & App Shell

| Feature | Description | Pri | Cx | Release |
|---|---|---|---|---|
| U1 Auth & accounts | Sign-up, login, MFA, device pairing | P0 | M | MVP |
| U2 Daily dashboard | Productivity/time/focus/mood at a glance | P1 | M | Beta |
| U3 Memory dashboard | Search, important events, key conversations | P0 | M | MVP |
| U4 Goal dashboard | Goal progress, weekly growth | P1 | S | Beta |
| U5 Analytics dashboard | Productivity/habit/emotional trend charts | P1 | M | Beta |
| U6 Settings & privacy center | Modes, consent, export/delete, retention | P0 | M | MVP |
| U7 Pendant management | Pairing, battery, firmware, modes | P0 | M | MVP |

## Module V — Hardware Platform

| Feature | Description | Pri | Cx | Release |
|---|---|---|---|---|
| V1 Pendant body | Lightweight, water-resistant, 12–16h wear, premium finish | P0 | XL | MVP* |
| V2 Mic array | 3–6 MEMS, beamforming, noise cancel, 360° far-field | P0 | XL | Prod |
| V3 On-device processor | Wake word, preprocessing, local inference, encryption | P0 | XL | Prod |
| V4 Connectivity | BLE, Wi-Fi, USB-C; LTE/eSIM optional | P0 | L | MVP* |
| V5 Battery + charging | 12–24h, fast + wireless charging | P0 | L | Prod |
| V6 Speaker | Public/private/Bluetooth output | P1 | L | Beta |
| V7 GPS module | GPS + Wi-Fi triangulation + cellular fallback | P2 | L | Prod |
| V8 Health sensors | HR, SpO2, temp, ECG, BP, respiration | P3 | XL | Future |
| V9 Gesture/tap controls | Tap/swipe/neck-tap commands | P2 | M | Prod |

> **\* MVP hardware = off-the-shelf reference/white-label BLE pendant**, not custom silicon. See [11_MVP_Recommendation.md](11_MVP_Recommendation.md) and [07_Technology_Decisions.md](07_Technology_Decisions.md). Custom V1–V5 hardware engineering begins at Production/Series-A.

---

## Priority rollup

- **P0 (MVP-critical):** A1–A3, B1–B3, B7, C1–C2, C4, C7, D1–D3, D6, M1–M6, U1, U3, U6, U7, V (reference HW).
- **P1 (Beta):** A4, A7, B4–B5, C3, C5–C6, D4–D5, E1–E4, F1–F2, F4–F6, H1, U2, U4–U5, V6.
- **P2 (Production):** A5–A6, E5–E6, G1–G4, H2–H4, I1–I5, M7, V2–V3, V5, V7, V9.
- **P3 (Future/Vision):** B6, J*, K*, L*, N*–T*, V8.

## Gaps & assumptions (PRD-level)
1. **[GAP] No explicit auth/identity model** in source — added in Module U + doc 05/09.
2. **[GAP] No data-retention periods specified** — assumed tiered (raw audio 0–7 days, transcripts 90 days free / unlimited paid) in Module B7 + doc 04.
3. **[ASSUMPTION] Speaker ID (A5) and emotional inference (G) are legally sensitive** (BIPA-style voiceprint risk) — deferred to Prod with explicit opt-in.
4. **[ASSUMPTION] Child/elder/health verticals require regulated handling** (consent of a third party / HIPAA / minors) — intentionally Future, after compliance maturity.
