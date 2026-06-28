import { Router } from "express";
import { z } from "zod";
import { auth, db } from "../config/firebase.js";
import { requireAuth, requireRole, type Role } from "../middleware/auth.js";

/**
 * Auth/role administration.
 * Sign-up & login happen client-side via the Firebase Auth SDK. This module
 * handles SERVER-side role assignment (custom claims) which the SDK cannot do.
 */
export const authRouter = Router();

const ROLES: Role[] = ["end_user", "admin", "manager", "product_owner", "developer", "guardian", "vendor"];

// GET /v1/auth/whoami — echo verified identity + role
authRouter.get("/whoami", requireAuth, (req, res) => {
  res.json({ data: req.user });
});

// POST /v1/auth/roles — admin assigns a role (custom claim + mirror to users doc)
authRouter.post("/roles", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    const { uid, role } = z
      .object({ uid: z.string().min(1), role: z.enum(ROLES as [Role, ...Role[]]) })
      .parse(req.body);

    await auth.setCustomUserClaims(uid, { role });

    // Upsert without clobbering createdAt — and without OMITTING it if this
    // profile doc doesn't exist yet, since admin's user list query orders by
    // createdAt and silently excludes docs missing that field.
    const userRef = db.collection("users").doc(uid);
    const userDoc = await userRef.get();
    const now = new Date().toISOString();
    if (userDoc.exists) {
      await userRef.set({ role, updatedAt: now }, { merge: true });
    } else {
      await userRef.set({ userId: uid, role, status: "active", createdAt: now, updatedAt: now });
    }
    await db.collection("audit_logs").add({
      actorId: req.user!.uid,
      actorRole: req.user!.role,
      action: "assign_role",
      targetUserId: uid,
      targetResource: `users/${uid}`,
      metadata: { role },
      createdAt: new Date().toISOString(),
    });
    res.json({ data: { uid, role, note: "User must re-authenticate to refresh claims." } });
  } catch (e) {
    next(e);
  }
});
