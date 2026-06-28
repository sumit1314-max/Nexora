# NEXORA — AI Memory Pendant (MVP)

> Your second brain, worn. NEXORA captures conversations (with consent), turns them into structured memory (tasks, commitments, decisions), and lets you ask *"what did I promise / what did they say / what do I need to do?"* — with cited answers.

This repository contains the **MVP implementation**. The product blueprint (vision, PRD, architecture, cost, risk, etc.) lives in [`docs/`](docs/) (files `00`–`15`). The **as-built, Firebase-based** decisions are documented in:

- [`docs/requirements.md`](docs/requirements.md) — frozen MVP scope
- [`docs/requirement-deviation-notes.md`](docs/requirement-deviation-notes.md) — **how the build deviates from the blueprint (Postgres→Firebase, etc.)**
- [`docs/firebase-architecture.md`](docs/firebase-architecture.md) — implementation architecture + diagrams
- [`docs/setup-guide.md`](docs/setup-guide.md) — local dev setup
- [`docs/sprint-board.md`](docs/sprint-board.md) — Phase 0/1 task board

## Stack (MVP)

| Layer | Choice |
|---|---|
| Mobile | React Native (Expo) |
| Web dashboard | Next.js (React) |
| API service | Node.js + TypeScript (Express) + `firebase-admin` |
| AI orchestrator | Python (FastAPI) + LangGraph-style coordinator |
| Database | **Firebase Firestore** (app data) + **Realtime DB** (chat/presence/live transcript) |
| Auth | **Firebase Authentication** (email/password, phone OTP, Google) + custom-claim RBAC |
| Vector recall | Firestore vector search (KNN) |
| Push | **Firebase Cloud Messaging (FCM)** |
| STT | Deepgram (primary) / Whisper (fallback) |
| LLM | Claude (primary) / OpenAI / local OSS (fallback) — provider-abstracted |
| Observability | **Self-hosted** Grafana + Prometheus + Loki + Tempo |
| Secrets | Firebase config + env vars (no paid secret manager) |

## Monorepo layout

```
nexora/
├── apps/
│   ├── mobile/            # React Native (Expo) app
│   └── web/               # Next.js dashboard + admin
├── services/
│   ├── api/               # TypeScript Express API (firebase-admin)
│   └── ai-orchestrator/   # Python FastAPI multi-agent AI pipeline
├── infrastructure/
│   ├── firebase/          # Firestore/RealtimeDB rules, indexes, schema
│   └── observability/     # Grafana/Prometheus/Loki/Tempo (docker-compose)
├── docs/                  # Blueprint (00-15) + MVP docs
├── firebase.json
├── .firebaserc
└── package.json           # npm workspaces
```

## Quick start

See [`docs/setup-guide.md`](docs/setup-guide.md). TL;DR:

```bash
npm install                       # root: installs JS workspaces
# configure services/api/.env and services/ai-orchestrator/.env (see .env.example files)
npm run dev:api                   # start API
npm run dev:web                   # start web dashboard
cd services/ai-orchestrator && uvicorn app.main:app --reload   # start AI orchestrator
docker compose -f infrastructure/observability/docker-compose.yml up -d   # observability
```

## Status

**Phase 0 (Foundation): complete.** **Phase 1 (Core MVP): in progress** — API auth/profile + Firebase wiring landed; AI orchestrator, chat, capture, dashboards scaffolded. See [`docs/sprint-board.md`](docs/sprint-board.md).
