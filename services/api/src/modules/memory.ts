import { Router } from "express";
import { z } from "zod";
import { db } from "../config/firebase.js";
import { requireAuth } from "../middleware/auth.js";
import { dbDuration } from "../observability/metrics.js";

/**
 * Memory module — read/list user memories, tasks, commitments.
 * Memories are CREATED by the AI orchestrator pipeline (server-only, with
 * provenance). Users can list, confirm/edit, and flip task/commitment status.
 */
export const memoryRouter = Router();

// GET /v1/memories?type=&limit=
memoryRouter.get("/memories", requireAuth, async (req, res, next) => {
  try {
    const { type, limit } = z
      .object({
        type: z.enum(["episodic", "semantic", "task", "relationship", "habit"]).optional(),
        limit: z.coerce.number().min(1).max(100).default(50),
      })
      .parse(req.query);

    const end = dbDuration.startTimer({ operation: "query", collection: "memories" });
    let q = db.collection("memories").where("userId", "==", req.user!.uid).where("status", "==", "active");
    if (type) q = q.where("type", "==", type);
    const snap = await q.orderBy("createdAt", "desc").limit(limit).get();
    end();

    res.json({
      data: snap.docs.map((d) => {
        const { embedding, ...rest } = d.data();
        return { id: d.id, ...rest };
      }),
    });
  } catch (e) {
    next(e);
  }
});

// GET /v1/commitments?status=open — the "what did I promise?" report (D6)
memoryRouter.get("/commitments", requireAuth, async (req, res, next) => {
  try {
    const { status } = z
      .object({ status: z.enum(["open", "fulfilled", "broken", "cancelled"]).default("open") })
      .parse(req.query);
    const snap = await db
      .collection("commitments")
      .where("userId", "==", req.user!.uid)
      .where("status", "==", status)
      .orderBy("dueAt", "asc")
      .get();
    res.json({ data: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch (e) {
    next(e);
  }
});

// GET /v1/tasks?status= — list the caller's tasks (drives the Tasks UI)
memoryRouter.get("/tasks", requireAuth, async (req, res, next) => {
  try {
    const { status } = z
      .object({ status: z.enum(["open", "done", "overdue", "cancelled"]).optional() })
      .parse(req.query);
    let q = db.collection("tasks").where("userId", "==", req.user!.uid);
    if (status) q = q.where("status", "==", status);
    const snap = await q.orderBy("createdAt", "desc").limit(100).get();
    res.json({ data: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch (e) {
    next(e);
  }
});

// PATCH /v1/tasks/:id — flip task status (done/cancelled)
memoryRouter.patch("/tasks/:id", requireAuth, async (req, res, next) => {
  try {
    const { status } = z
      .object({ status: z.enum(["open", "done", "cancelled"]) })
      .parse(req.body);
    const ref = db.collection("tasks").doc(req.params.id);
    const doc = await ref.get();
    if (!doc.exists || doc.data()?.userId !== req.user!.uid) {
      return res.status(404).json({ title: "not_found", status: 404, detail: "Task not found" });
    }
    await ref.update({
      status,
      ...(status === "done" ? { completedAt: new Date().toISOString() } : {}),
    });
    res.json({ data: { id: req.params.id, status } });
  } catch (e) {
    next(e);
  }
});
