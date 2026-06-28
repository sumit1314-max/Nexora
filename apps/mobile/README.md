# @nexora/mobile (Expo / React Native)

Phase 1.13 scaffold — auth, capture, recall, commitments, privacy. Built against
the same API contract already verified live from the web app
(`apps/web`) and the backend (`services/api`, `services/ai-orchestrator`).

**Status: code-complete, NOT runtime-verified.** This environment has no
iOS/Android simulator or device, so unlike the web app (verified live via
browser automation), this has only been typechecked — not run. Test on a real
device/simulator before treating it as done.

## Screens
- `app/login.tsx` — Firebase email/password sign-in + sign-up.
- `app/(tabs)/dashboard.tsx` — ask-your-second-brain + recent memories.
- `app/(tabs)/capture.tsx` — start a session, record a chunk (expo-av),
  upload to `POST /v1/sessions/:id/segments`, summarize, end session.
- `app/(tabs)/commitments.tsx` — "what did I promise?"
- `app/(tabs)/privacy.tsx` — consent gate/grant, erasure.

## Run
```bash
cd apps/mobile
npm install
npx expo start
```
Scan the QR code with Expo Go (iOS/Android), or press `a`/`i` for an
emulator/simulator.

## Known gaps vs. the full vision
- No BLE pendant pairing (phone-mic capture only).
- No background/continuous recording — push-to-talk only (`Record a chunk` →
  `Stop & upload` per utterance). Continuous capture needs a native dev build
  (not Expo Go) for background audio.
- No push notifications (FCM deferred, deviation D3).
- Recording uploads one chunk at a time; no live partial-transcript display
  (would need the Realtime DB `live_transcripts/{sessionId}` path wired in).
