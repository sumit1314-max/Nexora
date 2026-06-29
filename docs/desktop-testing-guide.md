# Testing NEXORA from the desktop app

The desktop app (`NEXORA.exe`) is the **frontend**. It talks to two local
backend services — the API (`:4001`) and the AI orchestrator (`:8000`). All
three must run together. The launcher script does this for you.

## One-click launch (recommended)

Double-click **`Start NEXORA.bat`** in the repo root.

It will:
1. Build the desktop app if it isn't built yet.
2. Start the API service (its own window).
3. Start the AI orchestrator (its own window).
4. Wait until both report healthy.
5. Open the NEXORA desktop window.

The two backend windows stay open and show live logs — **close them to stop
the backend**. Closing the NEXORA window stops just the app.

> The top-right of the app shows a **Backend online / offline** dot. If it's
> red, the API window has an error — check it. Login still works while
> offline (it's Firebase cloud auth), but data won't load until it's green.

## Manual launch (if you prefer)

```powershell
# Terminal 1 — API
npm run dev:api

# Terminal 2 — orchestrator
cd services\ai-orchestrator
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000

# Terminal 3 — desktop app (or just double-click the exe)
npm --workspace apps/desktop run start
```

## What you can test (every screen)

| Screen | What to try |
|---|---|
| **Login** | Create an account or sign in (email/password). |
| **Memories** | Ask "what did I promise?" — with no data it correctly says *no matching memory* (anti-hallucination). After capturing, memories appear here. |
| **Capture** | Grant consent first (Privacy tab) or it's blocked. Start a session → **Record a chunk** (speak) → **Stop & upload** → it transcribes + extracts. **Summarize session** produces a meeting summary. |
| **Tasks** | Action items extracted from captures. Mark **Done** / **Cancel** / **Reopen**. |
| **Commitments** | "What did I promise?" — promises extracted from captures. |
| **Notifications** | In-app notifications (commitment-due reminders, system messages). |
| **Privacy** | Grant/revoke capture consent, **Export** all your data as JSON, **Delete everything** (erasure). |
| **Admin** | Only visible if your account has the `admin` role. Lists users + AI job log. To make yourself admin: `node scripts/set-first-admin.mjs <your-email>` then sign out/in. |

## End-to-end "magic moment" test

1. Privacy → **Grant session consent**.
2. Capture → **Start session** → **Record a chunk**, say something like:
   *"Can you send me the budget by Friday? Sure, I'll send it Friday evening."*
   → **Stop & upload**.
3. Wait a few seconds (extraction runs in the background).
4. Tasks / Commitments → the promise and action item appear.
5. Memories → ask *"what did I promise?"* → cited answer.
6. Capture → **Summarize session** → meeting summary.

## Rebuilding after code changes

```bash
npm run build:desktop
```
Produces `apps/desktop/release/NEXORA-win-x64/NEXORA.exe`. See
[apps/desktop/README.md](../apps/desktop/README.md) for packaging notes
(including the antivirus caveat and how to get a real single-file installer).

## In-app debugging
The app has a **View → Toggle DevTools** menu (or `F12`) — open it to watch
the network/console while testing, exactly like a browser.
