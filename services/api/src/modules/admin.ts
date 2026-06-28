import { Router } from "express";
import { z } from "zod";
import { db } from "../config/firebase.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

/** Admin console module (Phase 1.14): user list + AI job log visibility. */
export const adminRouter = Router();

// GET /v1/admin/users?limit=
adminRouter.get("/admin/users", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    const { limit } = z.object({ limit: z.coerce.number().min(1).max(200).default(50) }).parse(req.query);
    const snap = await db.collection("users").orderBy("createdAt", "desc").limit(limit).get();
    res.json({ data: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch (e) {
    next(e);
  }
});

// GET /v1/admin/ai_tasks?status=&kind=&limit=
adminRouter.get("/admin/ai_tasks", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    const { status, kind, limit } = z
      .object({
        status: z.enum(["queued", "running", "done", "error"]).optional(),
        kind: z.enum(["extraction", "summary", "assistant_query", "embedding"]).optional(),
        limit: z.coerce.number().min(1).max(200).default(50),
      })
      .parse(req.query);

    let q: FirebaseFirestore.Query = db.collection("ai_tasks");
    if (status) q = q.where("status", "==", status);
    if (kind) q = q.where("kind", "==", kind);
    const snap = await q.orderBy("createdAt", "desc").limit(limit).get();
    res.json({ data: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch (e) {
    next(e);
  }
});

// GET /v1/admin/audit_logs?limit=
adminRouter.get("/admin/audit_logs", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    const { limit } = z.object({ limit: z.coerce.number().min(1).max(200).default(50) }).parse(req.query);
    const snap = await db.collection("audit_logs").orderBy("createdAt", "desc").limit(limit).get();
    res.json({ data: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch (e) {
    next(e);
  }
});
