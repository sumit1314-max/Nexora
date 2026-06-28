// Dev-only helper: mint a Firebase ID token for a test user so we can smoke-test
// the API without building a full client. Never used in production paths.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import admin from "firebase-admin";

const WEB_API_KEY = process.argv[2];
if (!WEB_API_KEY) {
  console.error("Usage: node scripts/get-test-token.mjs <FIREBASE_WEB_API_KEY> [uid]");
  process.exit(1);
}
const uid = process.argv[3] || "test-user-1";

const credPath = resolve(process.cwd(), "secrets/firebase-service-account.json");
const cred = JSON.parse(readFileSync(credPath, "utf-8"));
admin.initializeApp({ credential: admin.credential.cert(cred) });

const customToken = await admin.auth().createCustomToken(uid);

const resp = await fetch(
  `https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${WEB_API_KEY}`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: customToken, returnSecureToken: true }),
  }
);
const data = await resp.json();
if (!resp.ok) {
  console.error("Exchange failed:", data);
  process.exit(1);
}
console.log(data.idToken);
