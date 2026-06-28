import { Router } from "express";
import { z } from "zod";
import { db, messaging } from "../config/firebase.js";
import { env } from "../config/env.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

/**
 * Notifications module — FCM push + in-app notification records.
 * Events: message, ai_task_done, commitment_due, system, admin.
 */
export const notificationsRouter = Router();

// GET /v1/notifications — list own (newest first)
notificationsRouter.get("/notifications", requireAuth, async (req, res, next) => {
  try {
    const snap = await db
      .collection("notifications")
      .where("userId", "==", req.user!.uid)
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();
    res.json({ data: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch (e) {
    next(e);
  }
});

// POST /v1/notifications/register-token — store the device FCM token
notificationsRouter.post("/notifications/register-token", requireAuth, async (req, res, next) => {
  try {
    const { token } = z.object({ token: z.string().min(1) }).parse(req.body);
    await db
      .collection("users")
      .doc(req.user!.uid)
      .set({ fcmTokens: { [token]: new Date().toISOString() } }, { merge: true });
    res.json({ data: { registered: true } });
  } catch (e) {
    next(e);
  }
});

// Internal helper used by the pipeline to push + persist a notification.
export async function sendNotification(params: {
  userId: string;
  type: "message" | "ai_task_done" | "commitment_due" | "system" | "admin";
  title: string;
  body: string;
  data?: Record<string, string>;
}) {
  const ref = await db.collection("notifications").add({
    ...params,
    createdAt: new Date().toISOString(),
    readAt: null,
  });
  // FCM deferred (deviation D3): when disabled, the notification is persisted
  // in-app only (clients read GET /v1/notifications). Push is added later.
  if (env.FCM_ENABLED) {
    const userDoc = await db.collection("users").doc(params.userId).get();
    const tokens = Object.keys(userDoc.data()?.fcmTokens ?? {});
    if (tokens.length) {
      await messaging.sendEachForMulticast({
        tokens,
        notification: { title: params.title, body: params.body },
        data: { type: params.type, notifId: ref.id, ...(params.data ?? {}) },
      });
    }
  }
  return ref.id;
}

// POST /v1/notifications/test — admin: send a test push to a user
notificationsRouter.post(
  "/notifications/test",
  requireAuth,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const { userId, title, body } = z
        .object({ userId: z.string(), title: z.string(), body: z.string() })
        .parse(req.body);
      const id = await sendNotification({ userId, type: "system", title, body });
      res.json({ data: { notifId: id } });
    } catch (e) {
      next(e);
    }
  }
);
