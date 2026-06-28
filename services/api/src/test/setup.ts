import { vi } from "vitest";

// Required env vars so config/env.ts's startup validation doesn't exit(1).
// GOOGLE_APPLICATION_CREDENTIALS is intentionally left unset so firebase.ts
// takes the applicationDefault() branch instead of reading a real file.
process.env.FIREBASE_PROJECT_ID = "test-project";
process.env.NODE_ENV = "test";
process.env.PORT = "4001";
process.env.STORAGE_BACKEND = "local";
process.env.LOCAL_STORAGE_DIR = "./.data/audio-test";

// Tests never need a real Firebase backend — mock the entire admin SDK so
// importing config/firebase.ts (a side-effecting module) doesn't attempt
// any real initialization, network calls, or credential file reads.
vi.mock("firebase-admin", () => {
  const authStub = { verifyIdToken: vi.fn(), setCustomUserClaims: vi.fn() };
  const firestoreStub = { collection: vi.fn() };
  const admin = {
    apps: [],
    initializeApp: vi.fn(),
    credential: { cert: vi.fn(), applicationDefault: vi.fn() },
    auth: vi.fn(() => authStub),
    firestore: vi.fn(() => firestoreStub),
    database: vi.fn(() => ({})),
    storage: vi.fn(() => ({})),
    messaging: vi.fn(() => ({})),
  };
  return { default: admin, ...admin };
});
