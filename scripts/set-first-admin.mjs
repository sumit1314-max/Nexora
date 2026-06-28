// One-time bootstrap: promote a user to 'admin' by email. After the very
// first admin exists, use POST /v1/auth/roles (admin-only) for everyone else.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import admin from "firebase-admin";

const email = process.argv[2];
if (!email) {
  console.error("Usage: node scripts/set-first-admin.mjs <email>");
  process.exit(1);
}

const credPath = resolve(process.cwd(), "secrets/firebase-service-account.json");
const cred = JSON.parse(readFileSync(credPath, "utf-8"));
admin.initializeApp({ credential: admin.credential.cert(cred) });

const user = await admin.auth().getUserByEmail(email);
await admin.auth().setCustomUserClaims(user.uid, { role: "admin" });

// Upsert without omitting createdAt if the profile doc doesn't exist yet —
// the admin user-list query orders by createdAt and drops docs missing it.
const userRef = admin.firestore().collection("users").doc(user.uid);
const userDoc = await userRef.get();
const now = new Date().toISOString();
if (userDoc.exists) {
  await userRef.set({ role: "admin", updatedAt: now }, { merge: true });
} else {
  await userRef.set({ userId: user.uid, role: "admin", status: "active", createdAt: now, updatedAt: now });
}

console.log(`Promoted ${email} (${user.uid}) to admin. They must sign out/in to refresh their ID token.`);
