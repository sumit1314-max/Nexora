import { Router } from "express";
import { db } from "../config/firebase.js";
import { requireAuth } from "../middleware/auth.js";

/** Dashboard stats (Phase 2 Home screen). Uses Firestore count() aggregations
 * so it stays cheap regardless of how much data the user has. */
export const statsRouter = Router();

// GET /v1/stats — at-a-glance counts for the Home dashboard
statsRouter.get("/stats", requireAuth, async (req, res, next) => {
  try {
    const uid = req.user!.uid;
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const [openTasks, openCommitments, memoriesThisWeek, sessions] = await Promise.all([
      db.collection("tasks").where("userId", "==", uid).where("status", "==", "open").count().get(),
      db.collection("commitments").where("userId", "==", uid).where("status", "==", "open").count().get(),
      db
        .collection("memories")
        .where("userId", "==", uid)
        .where("status", "==", "active")
        .where("createdAt", ">=", weekAgo)
        .count()
        .get(),
      db.collection("sessions").where("userId", "==", uid).count().get(),
    ]);

    res.json({
      data: {
        openTasks: openTasks.data().count,
        openCommitments: openCommitments.data().count,
        memoriesThisWeek: memoriesThisWeek.data().count,
        sessions: sessions.data().count,
      },
    });
  } catch (e) {
    next(e);
  }
});
