import { Router } from "express";
import { z } from "zod";
import { db } from "../config/firebase.js";
import { requireAuth } from "../middleware/auth.js";
import { deleteUserAudio } from "../lib/storage.js";
import { logger } from "../config/logger.js";

/**
 * Privacy module (Phase 1.11): consent lifecycle, data export, and erasure.
 * Consents are append-only/server-written (firestore.rules denies client
 * writes on /consents) — this module is the only path that creates them.
 */
export const privacyRouter = Router();

const CONSENT_SCOPES = ["session", "person", "biometric", "health", "location", "sharing"] as const;

// POST /v1/consents — grant a consent
privacyRouter.post("/consents", requireAuth, async (req, res, next) => {
  try {
    const { scope, jurisdiction, evidence, subjectPersonId } = z
      .object({
        scope: z.enum(CONSENT_SCOPES),
        jurisdiction: z.string().default("unspecified"),
        evidence: z.record(z.any()).default({}),
        subjectPersonId: z.string().optional(),
      })
      .parse(req.body);

    const ref = db.collection("consents").doc();
    const now = new Date().toISOString();
    await ref.set({
      userId: req.user!.uid,
      scope,
      subjectPersonId: subjectPersonId ?? null,
      jurisdiction,
      state: "granted",
      evidence,
      grantedAt: now,
      revokedAt: null,
    });

    res.status(201).json({ data: { id: ref.id, scope, state: "granted", grantedAt: now } });
  } catch (e) {
    next(e);
  }
});

// GET /v1/consents — list the caller's consents
privacyRouter.get("/consents", requireAuth, async (req, res, next) => {
  try {
    const snap = await db.collection("consents").where("userId", "==", req.user!.uid).get();
    res.json({ data: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch (e) {
    next(e);
  }
});

// POST /v1/consents/:id/revoke
privacyRouter.post("/consents/:id/revoke", requireAuth, async (req, res, next) => {
  try {
    const ref = db.collection("consents").doc(req.params.id);
    const doc = await ref.get();
    if (!doc.exists || doc.data()?.userId !== req.user!.uid) {
      return res.status(404).json({ title: "not_found", status: 404, detail: "Consent not found" });
    }
    const revokedAt = new Date().toISOString();
    await ref.update({ state: "revoked", revokedAt });
    res.json({ data: { id: req.params.id, state: "revoked", revokedAt } });
  } catch (e) {
    next(e);
  }
});

/** True if the user has a currently-granted consent for the given scope. */
export async function hasActiveConsent(userId: string, scope: (typeof CONSENT_SCOPES)[number]): Promise<boolean> {
  const snap = await db
    .collection("consents")
    .where("userId", "==", userId)
    .where("scope", "==", scope)
    .where("state", "==", "granted")
    .limit(1)
    .get();
  return !snap.empty;
}

/** Returns the most recent granted consent id for the scope, or null. */
export async function activeConsentId(userId: string, scope: (typeof CONSENT_SCOPES)[number]): Promise<string | null> {
  const snap = await db
    .collection("consents")
    .where("userId", "==", userId)
    .where("scope", "==", scope)
    .where("state", "==", "granted")
    .limit(1)
    .get();
  return snap.empty ? null : snap.docs[0].id;
}

// GET /v1/privacy/export — JSON bundle of all the caller's data
privacyRouter.get("/privacy/export", requireAuth, async (req, res, next) => {
  try {
    const uid = req.user!.uid;
    const collections = ["sessions", "memories", "tasks", "commitments", "consents", "notifications", "devices"];
    const bundle: Record<string, unknown[]> = {};

    for (const col of collections) {
      const snap = await db.collection(col).where("userId", "==", uid).get();
      bundle[col] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }

    // segments live under sessions/{id}/segments — flatten them in
    const segments: unknown[] = [];
    for (const session of bundle.sessions as { id: string }[]) {
      const segSnap = await db.collection("sessions").doc(session.id).collection("segments").get();
      segments.push(...segSnap.docs.map((d) => ({ id: d.id, sessionId: session.id, ...d.data() })));
    }
    bundle.segments = segments;

    const profileDoc = await db.collection("users").doc(uid).get();
    bundle.profile = profileDoc.exists ? [{ id: uid, ...profileDoc.data() }] : [];

    res.json({ exportedAt: new Date().toISOString(), userId: uid, data: bundle });
  } catch (e) {
    next(e);
  }
});

// POST /v1/privacy/erase — delete the caller's data (right to erasure)
privacyRouter.post("/privacy/erase", requireAuth, async (req, res, next) => {
  try {
    const uid = req.user!.uid;

    // Consents and audit_logs are intentionally NOT deleted — they're the
    // append-only compliance record that this very erasure relies on.
    const erasableCollections = ["memories", "tasks", "commitments", "notifications", "devices", "ai_tasks"];
    for (const col of erasableCollections) {
      const snap = await db.collection(col).where("userId", "==", uid).get();
      await Promise.all(snap.docs.map((d) => d.ref.delete()));
    }

    // sessions + their segments subcollections
    const sessionsSnap = await db.collection("sessions").where("userId", "==", uid).get();
    for (const sessionDoc of sessionsSnap.docs) {
      const segSnap = await sessionDoc.ref.collection("segments").get();
      await Promise.all(segSnap.docs.map((d) => d.ref.delete()));
      await sessionDoc.ref.delete();
    }

    await deleteUserAudio(uid).catch((e) => logger.warn({ err: e, uid }, "no local audio to erase"));

    await db
      .collection("users")
      .doc(uid)
      .set({ userId: uid, status: "deleted", erasedAt: new Date().toISOString() }, { merge: true });

    await db.collection("audit_logs").add({
      actorId: uid,
      actorRole: req.user!.role,
      action: "self_erasure",
      targetUserId: uid,
      targetResource: "all",
      metadata: { collections: erasableCollections.concat("sessions") },
      ip: req.ip,
      createdAt: new Date().toISOString(),
    });

    res.json({ data: { userId: uid, erased: true } });
  } catch (e) {
    next(e);
  }
});
