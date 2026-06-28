# Setup Guide (Local Development)
## NEXORA AI Memory Pendant

End-to-end local setup. Estimated time: ~30–45 min (excluding account creation).

---

## 1. Prerequisites
| Tool | Version | Install |
|---|---|---|
| Node.js | ≥ 20 | https://nodejs.org |
| Python | ≥ 3.11 | https://python.org |
| Docker Desktop | latest | for observability stack |
| Firebase CLI | latest | `npm i -g firebase-tools` |
| Java JDK | ≥ 11 | required by Firebase emulators |
| Expo CLI | latest | `npm i -g expo` (mobile) |

## 2. External accounts & keys (create these)
| Service | What you need | Put in |
|---|---|---|
| **Firebase project** | Create at console.firebase.google.com → enable Auth (Email, Phone, Google), Firestore, Realtime DB, Storage, Cloud Messaging | `.env`, `.firebaserc` (`projectId`) |
| **Service account** | Project Settings → Service Accounts → Generate key → save JSON to `./secrets/firebase-service-account.json` (gitignored) | `GOOGLE_APPLICATION_CREDENTIALS` |
| **Web/mobile config** | Project Settings → your apps → SDK config | `FIREBASE_API_KEY`, `FIREBASE_APP_ID`, etc. |
| **Deepgram** | API key (STT) | `DEEPGRAM_API_KEY` |
| **Anthropic (Claude)** | API key (LLM) | `ANTHROPIC_API_KEY` |
| **OpenAI** (optional fallback) | API key | `OPENAI_API_KEY` |

> All secrets go in `.env` files (gitignored). Never commit the service-account JSON. See deviation D4.

## 3. Install
```bash
# from repo root (D:\sumit\Nexora)
npm install                                   # JS workspaces (api, web, mobile)

# AI orchestrator (Python)
cd services/ai-orchestrator
python -m venv .venv
.venv\Scripts\activate        # Windows PowerShell:  .venv\Scripts\Activate.ps1
pip install -r requirements.txt
cd ../..
```

## 4. Configure env
```bash
cp .env.example .env
cp services/api/.env.example services/api/.env
cp services/ai-orchestrator/.env.example services/ai-orchestrator/.env
# fill in the keys from step 2
```

## 5. Firebase: deploy rules / run emulators
```bash
firebase login
firebase use nexora-mvp                       # or your project id

# Option A — local emulators (recommended for dev; no cloud cost)
firebase emulators:start                      # Auth:9099 Firestore:8080 RTDB:9000 Storage:9199 UI:4000

# Option B — deploy rules/indexes to the real project
firebase deploy --only firestore:rules,firestore:indexes,database,storage
```

## 6. Run services
```bash
# Terminal 1 — API (http://localhost:4001)
npm run dev:api

# Terminal 2 — AI orchestrator (http://localhost:8000)
cd services/ai-orchestrator && uvicorn app.main:app --reload --port 8000

# Terminal 3 — Web dashboard (http://localhost:3000)
npm run dev:web

# Terminal 4 — Mobile (Expo)
cd apps/mobile && npx expo start

# Terminal 5 — Observability
npm run obs:up         # Grafana http://localhost:3001
```

## 7. Verify
- API health: `GET http://localhost:4001/health` → `{ "status": "ok" }`
- API metrics: `GET http://localhost:4001/metrics` → Prometheus text
- Orchestrator: `GET http://localhost:8000/health`
- Grafana → Prometheus datasource shows `nexora-api` target UP.

## 8. First user & role
1. Create a user via the app (or Auth emulator UI).
2. Promote to admin (one-time, server-side):
   ```bash
   # via API admin script (see services/api/README) or Admin SDK:
   #   admin.auth().setCustomUserClaims(uid, { role: 'admin' })
   ```
3. Re-login to refresh the ID token with the new claim.

## 9. Troubleshooting
| Symptom | Fix |
|---|---|
| API exits on boot | A required env var is missing — it fails loudly by design. Check `services/api/.env`. |
| `permission-denied` from Firestore | ID token lacks the right `role` claim, or rules deny it. Re-login after setting claims. |
| Emulator port in use | Change ports in `firebase.json` emulators block. |
| Prometheus target DOWN | On Windows/Mac, services must be reachable at `host.docker.internal` (already configured). |

## 10. Secrets inventory (keep current)
`FIREBASE_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS`, `FIREBASE_API_KEY`, `FIREBASE_APP_ID`, `FIREBASE_DATABASE_URL`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `DEEPGRAM_API_KEY`, `AI_ORCHESTRATOR_URL`, `OTEL_EXPORTER_OTLP_ENDPOINT`.
