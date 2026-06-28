import AsyncStorage from "@react-native-async-storage/async-storage";
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, initializeAuth } from "firebase/auth";
// @firebase/auth's own package.json exports a "react-native" condition with
// the correct types for this, but the "firebase/auth" umbrella subpackage
// doesn't forward that condition — so plain `tsc` can't see it even though
// Metro (Expo's actual bundler) resolves this import correctly at runtime
// via its own resolution algorithm. Known Firebase-SDK/Expo packaging gap.
// @ts-expect-error -- see comment above; resolves fine under Metro
import { getReactNativePersistence } from "firebase/auth";

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
};

export const firebaseApp = getApps().length ? getApp() : initializeApp(config);

// RN has no window.localStorage — Auth needs an explicit persistence layer
// or it silently falls back to in-memory (session lost on app restart).
// initializeAuth() throws if called twice on the same app (e.g. Fast
// Refresh re-running this module) — fall back to the existing instance.
let authInstance;
try {
  authInstance = initializeAuth(firebaseApp, { persistence: getReactNativePersistence(AsyncStorage) });
} catch {
  authInstance = getAuth(firebaseApp);
}
export const auth = authInstance;
