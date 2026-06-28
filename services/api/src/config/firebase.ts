import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import admin from "firebase-admin";
import { env } from "./env.js";
import { logger } from "./logger.js";

/**
 * Firebase Admin SDK init.
 * - Uses GOOGLE_APPLICATION_CREDENTIALS (service-account JSON) if set.
 * - Falls back to application-default credentials (e.g., Cloud Run) otherwise.
 * - Honors FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST for local dev.
 */
if (!admin.apps.length) {
  if (!env.GOOGLE_APPLICATION_CREDENTIALS && !process.env.FIRESTORE_EMULATOR_HOST) {
    logger.warn(
      "No GOOGLE_APPLICATION_CREDENTIALS set and not using emulator — relying on application-default credentials."
    );
  }
  // Resolved against process.cwd() (the workspace dir this service runs from),
  // not against this file's directory — require()'s module-relative resolution
  // would otherwise look inside src/config/.
  const credential = env.GOOGLE_APPLICATION_CREDENTIALS
    ? admin.credential.cert(
        JSON.parse(readFileSync(resolve(process.cwd(), env.GOOGLE_APPLICATION_CREDENTIALS), "utf-8"))
      )
    : admin.credential.applicationDefault();

  admin.initializeApp({
    projectId: env.FIREBASE_PROJECT_ID,
    credential,
    databaseURL: env.FIREBASE_DATABASE_URL,
    storageBucket: env.FIREBASE_STORAGE_BUCKET,
  });
  logger.info({ projectId: env.FIREBASE_PROJECT_ID }, "Firebase Admin initialized");
}

export const auth = admin.auth();
export const db = admin.firestore();
export const rtdb = admin.database();
export const storage = admin.storage();
export const messaging = admin.messaging();
export { admin };
