import { Router } from "express";
import { z } from "zod";
import { db } from "../config/firebase.js";
import { requireAuth } from "../middleware/auth.js";
import { dbDuration } from "../observability/metrics.js";

/** User profile module — Firestore `users/{uid}` CRUD (owner-scoped). */
export const usersRouter = Router();

const profileSchema = z.object({
  displayName: z.string().min(1).max(120).optional(),
  phone: z.string().max(20).optional(),
  locale: z.string().max(10).optional(),
  timezone: z.string().max(64).optional(),
  preferences: z.record(z.unknown()).optional(),
});

// GET /v1/me — current user's profile
usersRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const end = dbDuration.startTimer({ operation: "get", collection: "users" });
    const doc = await db.collection("users").doc(req.user!.uid).get();
    end();
    if (!doc.exists) {
      // lazily create a minimal profile on first access
      const base = {
        userId: req.user!.uid,
        email: req.user!.email ?? null,
        role: req.user!.role,
        status: "active",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await db.collection("users").doc(req.user!.uid).set(base);
      return res.json({ data: base });
    }
    res.json({ data: doc.data() });
  } catch (e) {
    next(e);
  }
});

// PATCH /v1/me — update own profile (role/tenant/status are NOT editable here)
usersRouter.patch("/me", requireAuth, async (req, res, next) => {
  try {
    const patch = profileSchema.parse(req.body);
    const update = { ...patch, updatedAt: new Date().toISOString() };
    await db.collection("users").doc(req.user!.uid).set(update, { merge: true });
    res.json({ data: { ...update } });
  } catch (e) {
    next(e);
  }
});
