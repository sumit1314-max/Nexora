# @nexora/web (Next.js dashboard)

Web dashboard + admin for NEXORA. **Scaffold pending (Phase 1.12/1.14).**

## Planned screens
- **Memory dashboard** — search bar (→ `POST /v1/assistant/query`), timeline of memories, one-tap confirm/edit/delete of extracted items.
- **Commitments** — "what did I promise?" (`GET /v1/commitments?status=open`).
- **Privacy center** — recording modes, consent log, export, delete (erasure).
- **Admin** — user management, role assignment (`POST /v1/auth/roles`), AI-task logs.

## Stack
Next.js (App Router) + React + Firebase Web SDK (Auth) + the `@nexora/api` REST API.

## Init (next milestone)
```bash
npx create-next-app@latest . --ts --app --eslint
# add firebase web SDK + auth context; call API with the user's ID token
```

## Auth pattern
Client signs in with Firebase Auth SDK → gets ID token → sends `Authorization: Bearer <token>` to the API. The API verifies + enforces RBAC.
