# Sprint Board — Phase 0 + Phase 1
## NEXORA AI Memory Pendant (Engineering-Manager deliverable)

Status legend: ✅ done · 🔶 in progress · ⬜ todo · 🔒 blocked. Owners use the simulated role names from the execution prompt. A live mirror of this board is created in Notion (connector).

---

## Phase 0 — Foundation

| ID | Task | Owner | Status |
|---|---|---|---|
| 0.1 | Requirements consolidation (`requirements.md`) | Product Owner | ✅ |
| 0.1b | Requirement deviation notes (`requirement-deviation-notes.md`) | Architect | ✅ |
| 0.2 | Repository initialized (monorepo, workspaces, root config) | DevOps | ✅ |
| 0.3 | Architecture + diagrams (`firebase-architecture.md`) | Architect | ✅ |
| 0.4 | Firebase schema + security rules (Firestore/RTDB/Storage) + indexes | Architect/Backend | ✅ |
| 0.5 | Setup guide (`setup-guide.md`) | DevOps | ✅ |
| 0.6 | Observability stack (Grafana/Prometheus/Loki/Tempo compose + configs) | DevOps | ✅ |
| 0.7 | Sprint board + Notion mirror | Eng Manager | 🔶 |

**Phase 0 exit:** ✅ scope frozen, repo + Firebase rules + architecture + observability in place. Remaining: AI spike validation against real audio (carry into 1.0).

---

## Phase 1 — Core MVP

| ID | Task | Owner | Status | Notes |
|---|---|---|---|---|
| 1.0 | AI spike: capture→STT→extraction→recall on real audio (golden set) | AI/Backend | ✅ | accepted per stakeholder decision (2026-06-29): full pipeline mechanics verified live (real STT round-trip, synthetic-but-realistic extraction/recall/summary scenarios); no human-labeled golden set against real recordings yet — flag before production launch |
| 1.1 | API skeleton (Express + firebase-admin, env-fail-fast, /health, /metrics) | Backend | ✅ | verified live |
| 1.2 | Auth + RBAC (verify ID token, custom-claim roles, admin set-claim) | Backend | ✅ | verified live (test ID token flow) |
| 1.3 | User profile module (Firestore CRUD) | Backend | ✅ | verified live (GET + PATCH /v1/me) |
| 1.4 | Capture + session + Storage upload + segment write | Backend | ✅ | verified live end-to-end |
| 1.5 | AI orchestrator (Coordinator + Memory Agent, STT/LLM clients) | AI | ✅ | verified live |
| 1.6 | Salience filter + extraction (tasks/commitments/decisions, provenance) | AI | ✅ | verified live — correctly rejects small talk |
| 1.7 | Memory write + embeddings + Firestore vector recall | AI/Backend | ✅ | verified live — OpenAI embeddings, Firestore KNN |
| 1.8 | Assistant (chat) endpoint — cited answers, no-hallucination contract | AI/Backend | ✅ | verified live — cited answer + correct refusal case |
| 1.9 | Meeting summaries | AI | ✅ | verified live (SummaryAgent + POST /v1/sessions/:id/summarize); no web UI surface yet |
| 1.10 | Notifications (FCM: message, ai_task_done, commitment_due) | Backend | ✅ | verified live; FCM push deferred (D3) — in-app only for MVP. Commitment-due scheduler wired + verified live (2026-06-29) |
| 1.11 | Privacy: recording modes, consent capture, export, delete (erasure) | Backend | ✅ | verified live — fail-closed consent gate, export, erasure + audit log |
| 1.12 | Web dashboard (Next.js): memory search/timeline, privacy center | Frontend | ✅ | verified live — login/signup, ask, memories, commitments, privacy center |
| 1.13 | Mobile app (Expo): auth, capture, pairing, recall, chat | Frontend | 🔶 | code-complete, typechecked, NOT runtime-verified — no simulator/device. **Superseded for now by 1.13b** (Windows desktop), which IS runtime-verified |
| 1.13b | Desktop app (Electron, Windows): auth, capture, recall, commitments, privacy, admin | Frontend | ✅ | verified live — NEXORA.exe built + run, embedded server confirmed serving real content. Device registry added (`/v1/devices`), capture page added to web app (shared by browser + desktop) |
| 1.14 | Admin dashboard (users, ai_task logs) | Frontend | ✅ | verified live — RBAC-gated, users + AI job log |
| 1.15 | Tests: unit (consent/RBAC/date-parse), integration, AI evals (golden) | QA | ✅ | 32 tests passing (14 API vitest, 18 orchestrator pytest) — anti-hallucination + provenance contracts covered |
| 1.16 | CI (GitHub Actions): lint, test, build, AI-eval subset | DevOps | ✅ | pushed to github.com/sumit1314-max/Nexora — first run passed (all 3 jobs: API, orchestrator, web) |

**Phase 1 exit criteria:** commitment-extraction recall ≥ 0.9; hallucination ≈ 0 (cited or "no match"); magic moment reproducible; consent fail-closed + export/delete verified; p95 assistant < 8 s; metrics in Grafana.

---

## Blockers / decisions — all resolved
| ID | Item | Resolution |
|---|---|---|
| B1 | Firebase project + service-account JSON | ✅ Provisioned (2026-06-28) |
| B2 | LLM/STT API keys (Anthropic, Deepgram, OpenAI) | ✅ Provisioned (2026-06-28) |
| B3 | Vendor/concierge marketplace in MVP? | ✅ Confirmed OUT of MVP (2026-06-29, see deviation D8) |

## Open items carried to Phase 2
- Mobile app (1.13) needs runtime verification on a real device/simulator — none available in this dev environment.
- AI spike (1.0) validated via pipeline mechanics + synthetic scenarios only — no human-labeled golden set of real recordings yet; revisit before production launch.
- Cloud Storage backend (currently local disk, D9) and FCM push (currently in-app only, D3) are deliberate MVP simplifications — flip when scaling beyond a single host / adding mobile push.

## Reporting cadence
Milestone reports use: **Completed / In Progress / Blockers / Next Steps** (execution prompt §10).
