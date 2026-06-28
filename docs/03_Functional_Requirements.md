# 03 — Functional Requirements
## Nexora AI Memory Pendant

Implementation-ready breakdown of each module: inputs, outputs, workflow, processing logic, validation, edge cases, error handling, dependencies, integrations. Depth is concentrated on **MVP + Beta modules (A–H, M, U)**; Future modules (I–T) are specified at epic level.

> Conventions: "device" = pendant, "app" = mobile companion, "platform" = cloud backend. Latency targets reference [04_Non_Functional_Requirements.md](04_Non_Functional_Requirements.md).

---

## Module A — Capture & Transcription

### A1/A2 Audio capture + wake/VAD
- **Inputs:** raw mic stream (or phone mic in app-only MVP); wake-word event; push-to-talk button; mute-switch state; current recording mode (M5).
- **Outputs:** segmented audio chunks (Opus, 16 kHz mono) with timestamps + session metadata; VAD speech/silence markers.
- **Workflow:** mute-switch OFF → wake-word/PTT or continuous (if enabled) → VAD gates silence → buffer chunk (e.g., 20–30 s) → encrypt → enqueue for upload (or local store if offline).
- **Processing logic:** on-device VAD drops silence to save power/cost; chunk on speaker-pause or max-duration; tag chunk with `session_id`, `device_id`, `started_at`, `mode`, `consent_state`.
- **Validation:** reject if mute ON, consent absent for mode, or storage quota exceeded; enforce max session length.
- **Edge cases:** mid-sentence chunk boundary (overlap 1–2 s windows); device disconnect mid-capture (flush buffer); simultaneous speakers (pass to diarization); very low SNR (flag low-confidence).
- **Error handling:** upload failure → exponential backoff retry from local queue; corrupt chunk → drop + log + telemetry; clock skew → server-side timestamp reconciliation.
- **Dependencies:** V (hardware), M (consent/mode), A3.
- **Integrations:** none external (capture is first-party).

### A3 Real-time STT
- **Inputs:** audio chunk, language hint, user vocabulary/keyterms (names, projects).
- **Outputs:** transcript segments `{text, start, end, confidence, lang}`; partial (streaming) + final.
- **Workflow:** chunk → STT provider (streaming WS) → partial tokens to app live → finalized segment persisted → emit `transcript.created` event to Semantic pipeline (C).
- **Logic:** keyterm prompting to boost proper nouns; per-user language profile; confidence threshold routes low-confidence segments for re-processing.
- **Validation:** language supported; audio duration > min; confidence floor for downstream extraction.
- **Edge cases:** code-switching (Hindi/English mix) → multilingual model; profanity/PII → optional redaction (M); non-speech audio → discard.
- **Errors:** provider timeout → fallback provider or queue; rate-limit → backpressure queue.
- **Integrations:** **Deepgram (primary)** streaming + diarization; **Whisper (self-host)** batch fallback. (See doc 07.)

### A4/A5 Diarization & Speaker ID
- **Inputs:** finalized audio + transcript; enrolled voiceprints (A5, opt-in only).
- **Outputs:** speaker-labeled segments (`speaker_0…n`); for A5, resolved `person_id` when matched.
- **Workflow:** diarize → cluster speakers within session → (A5) match clusters to enrolled voiceprints above similarity threshold → else "unknown."
- **Logic:** overlap-aware diarization for meetings; carry speaker identity across a session, not across sessions unless A5 enrolled.
- **Validation (A5):** explicit written consent + enrollment before any voiceprint stored (BIPA/DPDP compliance — see doc 14).
- **Edge cases:** >6 speakers; near-identical voices; voice over phone speaker.
- **Errors:** low-confidence match → leave "unknown," never guess identity.

---

## Module C — Semantic Understanding

### C1/C2/C4 Task, commitment, deadline extraction
- **Inputs:** transcript segments (with speaker labels), user/persona context, current datetime + timezone.
- **Outputs:** structured items: `Task{title, owner, due_date?, source_segment, confidence}`, `Commitment{text, promisor, promisee?, due?, status=open}`.
- **Workflow:** salience filter (C7) → LLM extraction with function-calling schema → date resolver (C4) normalizes "Friday/tomorrow/tonight" → dedupe against existing open items → persist + link to source segment.
- **Logic:** distinguish *task* (something to do) vs *commitment* (a promise made to/by user — triggers later follow-up check D6/H2); owner inference from speaker labels ("I'll…" = user; "can you…" directed at user).
- **Validation:** require verb-of-action; drop hypotheticals ("maybe I should"); confidence threshold; due date must be future.
- **Edge cases:** conditional commitments ("if X then I'll Y"); recurring ("every Monday"); cancelled later in same convo (supersede); ambiguous owner → mark unassigned for user confirmation.
- **Errors:** LLM hallucination control — every item must cite a `source_segment`; items without provenance are rejected. Low-confidence → "suggested," surfaced for one-tap confirm.
- **Dependencies:** A3/A4, B (storage), Memory lifecycle.

### C3/C5/C6 Decisions, ideas/risks, entity tagging
- **Outputs:** `Decision{statement, context, participants}`, `Idea`, `Risk`, `Entity{type=person|project|place|org, name}`.
- **Logic:** entity tags feed search (D2) and relationship memory (B4); ideas/risks fill the "idea vault."
- **Edge cases:** entity disambiguation (two "Rahul"s) → link to person via context/relationship memory.

### C7 Salience / noise filter
- **Logic:** classify each segment as keep/discard using lightweight model + heuristics (presence of action verbs, names, dates, decisions, emotional markers). Discarded segments are not stored as memory (cost + privacy), only optionally as raw transcript per retention mode.
- **Why critical:** controls storage cost, LLM spend, and "noise over signal" — the #1 UX failure mode of memory wearables.

---

## Module B — Memory Engine

- **Inputs:** structured items from C (tasks, commitments, decisions, facts, entities, emotions); embeddings.
- **Outputs:** persisted, typed memory objects; vector index for semantic recall; relationship/habit aggregates.
- **Workflow:** item → classify into memory type (episodic/semantic/task/relationship/habit) → embed (vector) → store (relational + vector) → update aggregates (e.g., habit counters, relationship facts).
- **Logic (memory types):**
  - **Episodic (B1):** event with time/place/participants.
  - **Semantic (B2):** durable fact; supersede on contradiction (keep history).
  - **Task (B3):** lifecycle open→done/overdue/cancelled.
  - **Relationship (B4):** per-`person_id` fact list + sentiment.
  - **Habit (B5):** derived pattern (e.g., "procrastinates after lunch") with evidence count + confidence.
- **B7 Lifecycle:** retention tiers — raw audio purged ≤7 days (configurable), transcripts per plan, structured memory long-lived; user delete cascades to vectors + derived aggregates; export produces full JSON + media bundle.
- **Validation:** every memory references provenance; PII tagged; retention mode honored.
- **Edge cases:** contradictory facts (versioning); duplicate memories (merge); deletion of a memory that fed a habit aggregate (recompute).
- **Errors:** vector/relational write must be transactional or reconcilable (outbox pattern).

---

## Module D — AI Assistant & Life Search

- **Inputs:** natural-language query, user_id, time filters, optional person/project filter.
- **Outputs:** answer (text + optional speech) with **cited source memories** + timestamps.
- **Workflow (RAG):** query → intent/parse (time range, entities) → hybrid retrieval (vector + keyword + structured filters) → rank → LLM synthesis with citations → return + log.
- **Logic:** queries map to memory types ("promises" → commitments; "what did X say" → segments by person; "summarize week" → period aggregation D5). Always show sources so the user can verify (anti-hallucination).
- **Validation:** scope strictly to requesting user's data (tenant isolation); reject cross-user retrieval.
- **Edge cases:** no results (say so, never fabricate); ambiguous time ("Monday" — which?); huge result set (summarize + paginate).
- **Errors:** retrieval timeout → degrade to keyword search; LLM failure → return raw top memories.
- **Integrations:** LLM (Claude/open model), vector DB.

### D3 Meeting summaries
- **Workflow:** on session end (or meeting boundary) → gather session transcript + extracted items → LLM produces `{summary, decisions[], action_items[], participants}` → store + notify.
- **Edge cases:** very long meetings (map-reduce summarization); multi-meeting day (segment by gaps/location).

### D6 Commitment/promise report
- **Logic:** list open commitments; flag overdue; on follow-up evidence in later transcripts, auto-close ("did you send it?" → "yes" closes).

---

## Module E — Productivity & Life Analytics

- **Inputs:** tasks (B3), session/time data (A + location I), focus signals, goal data (F1).
- **Outputs:** `ProductivityScore (0–100)`, time-usage breakdown, deep-work sessions, task stats.
- **E1 Score logic:** weighted blend — deep-work duration, focus time, goal progress, completed vs created tasks; transparent factor breakdown shown to user. **[ASSUMPTION]** exact weights are a tunable config (default: 35% deep work, 25% tasks done, 20% goal progress, 20% low-distraction).
- **E2 Time usage:** classify time blocks (work/sleep/social/commute/entertainment/waste) from activity (E6) + location (E5) + calendar; daily rollup.
- **E3 Deep work:** detect uninterrupted focused intervals (low interruption, work context); count, avg duration, distraction count.
- **Validation:** insufficient data → show "not enough data yet," never a misleadingly precise score.
- **Edge cases:** days with little capture (partial score, flagged); timezone travel.
- **Errors:** missing inputs degrade gracefully (score from available signals).

---

## Module F — Personal Growth & Coaching

- **F1 Goals:** user sets goal `{title, type, target, deadline}`; AI computes progress %, pace, consistency; links related memories/tasks.
- **F2 Habits:** maintain positive/negative habit list with scores from B5 evidence; weekly trend.
- **F4 AI Diary:** nightly job aggregates day → `{highlights[], delays/wastes, focus windows, emotional notes, action_items[], insights[]}` (matches doc-1 §10 example) → store as dated entry → available in app + optional morning readout.
- **F5 Coaching:** generate daily advice from analytics + goals + habits + emotions; tone configurable; must be specific and evidence-linked ("Productivity drops after lunch → schedule deep work 9–11am").
- **F6 Smart nudging:** rules + ML triggers (location entry, calendar, commitment due) → contextual suggestion; rate-limited to avoid nag fatigue.
- **Edge cases:** conflicting goals; demotivating streak breaks (frame constructively); over-nudging (frequency caps, user controls).
- **Errors:** coaching must never assert clinical/medical claims (guardrail) — see G.

---

## Module G — Behavioral & Emotional Intelligence (Prod)

- **Inputs:** voice features (tone, speed, tremor), word choice, interaction patterns.
- **Outputs:** emotion estimates, social metrics (interrupts, listening ratio), decision-quality log, mood trends.
- **Logic:** treat as **signals, not diagnoses**; always probabilistic with confidence; aggregate over time for trends (more reliable than per-moment).
- **Validation / guardrails:** explicit opt-in; never output clinical labels; crisis-language detection routes to safe resources, not amateur therapy.
- **Edge cases:** sarcasm, acting, cultural tone differences → low confidence; non-user voices excluded from *user's* emotional profile.
- **Compliance:** emotional inference + voiceprints are sensitive biometric data — explicit consent, strong retention controls (doc 14).

---

## Module H — Proactive Voice Assistant

- **H1 Reactive:** query via voice → STT → D → TTS reply to speaker/earbud.
- **H2 Proactive:** trigger engine (commitment due, focus drop, goal behind) → compose short spoken nudge → respect quiet hours/mode → deliver.
- **H3 Emergency speech:** highest priority channel, bypasses quiet hours.
- **H4 Output modes:** public speaker / private earbud / Bluetooth; whisper volume.
- **Edge cases:** speaking during a meeting (suppress non-urgent; haptic instead); privacy (don't read sensitive content aloud in public mode).
- **Integrations:** TTS (e.g., ElevenLabs/Azure/Coqui); BLE audio.

---

## Module M — Privacy, Trust & Compliance (cross-cutting)

- **M1 Consent:** capture consent state per session and (where required) per identified person; log immutably; surface "recording" status clearly.
- **M2 Mute + LED:** hardware mute physically gates mic; LED indicates active recording (legal + ethical).
- **M3 Encryption:** TLS in transit; AES-256 at rest; per-user data keys; consider client-side encryption for transcripts.
- **M4 Ownership:** one-tap export (full data bundle) and delete (hard delete + cascade) — verifiable.
- **M5 Recording modes:** Full recording / Transcription-only (no audio stored) / No-storage (ephemeral) / Private (capture disabled). Mode is enforced at capture (A1).
- **M6 Compliance:** consent-state machine supports two-party-consent jurisdictions; DPDP/GDPR data-subject rights (access, erasure, portability); HIPAA-ready posture gated for health module; region-based feature gating.
- **Edge cases:** recording a non-consenting third party (mode/jurisdiction-aware capture; optional "bystander" auto-redaction of unenrolled voices); cross-border data (region pinning).
- **Errors:** any ambiguity in consent → fail closed (do not store).

---

## Module U — Dashboards & App Shell

- **U1 Auth:** email/OAuth sign-up, MFA, secure device pairing (BLE + QR/OTP), session/token management.
- **U3 Memory dashboard:** search bar (D2), timeline of important events, key conversations, one-tap confirm/edit/delete of extracted items.
- **U6 Privacy center:** mode switching, consent log, export/delete, retention settings, connected-people management.
- **U7 Pendant mgmt:** pairing status, battery, firmware OTA, mode, storage usage.
- **Validation:** all destructive actions confirmed; export/delete authenticated + audited.

---

## Future modules I–T (epic-level functional notes)

- **I (Safety/GPS):** location ingestion → geofence engine (enter/exit events) → alert fan-out to guardians; SOS state machine (trigger → locate → record → notify → call). Requires hardware GPS (V7) + family accounts (doc 05).
- **N (Health):** prescription OCR → structured med schedule → reminder engine + adherence tracking + pharmacy reorder integration (1mg/PharmEasy/Apollo). Triage is **advisory, non-diagnostic**, with hard ER-escalation rules.
- **O (Elder care):** sensor-based fall/wander detection → guardian alert; wellness check dialogs.
- **P (Child):** geofenced school mode; keyword-based stranger/bully risk scoring (high false-positive sensitivity → human-in-loop alerts, never autonomous accusation).
- **Q (Fraud):** real-time scam-phrase detection during calls → instant warning; voice authentication of known contacts.
- **R (Finance):** bill/EMI reminders; spend categorization; voice payments via UPI (PhonePe/Paytm/GPay) with mandatory step-up auth.
- **S (Legacy):** immutable life archive; scheduled "future message" delivery.
- **T (Digital twin):** personality model trained on the user's own corpus; AI-clone draft replies with explicit human approval before any send.

> Each future module **must** re-enter the M (privacy/consent) and doc-14 risk gates before build, because they touch minors, patients, biometrics, or money.
