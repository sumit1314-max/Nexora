import { Router } from "express";
import { z } from "zod";
import { db } from "../config/firebase.js";
import { requireAuth } from "../middleware/auth.js";

/**
 * Device registry — the pendant blueprint's pairing model, reused for any
 * capture-capable client (pendant, mobile, desktop). A "device" here just
 * means "something that can call POST /v1/sessions/:id/segments" and wants
 * to be distinguishable in the admin view; software clients (desktop/web)
 * register themselves on first use instead of going through BLE pairing.
 */
export const devicesRouter = Router();

const DEVICE_MODELS = ["pendant", "mobile-app", "desktop-app", "web-browser"] as const;

// POST /v1/devices — register (or re-register) a device for the caller
devicesRouter.post("/devices", requireAuth, async (req, res, next) => {
  try {
    const { model, serial, firmwareVersion } = z
      .object({
        model: z.enum(DEVICE_MODELS),
        serial: z.string().optional(),
        firmwareVersion: z.string().optional(),
      })
      .parse(req.body);

    const now = new Date().toISOString();
    const ref = db.collection("devices").doc();
    await ref.set({
      userId: req.user!.uid,
      serial: serial ?? null,
      model,
      firmwareVersion: firmwareVersion ?? null,
      pairingState: "paired",
      batteryPct: null, // n/a for software clients
      lastSeenAt: now,
      createdAt: now,
    });

    res.status(201).json({ data: { id: ref.id, model } });
  } catch (e) {
    next(e);
  }
});

// GET /v1/devices — list the caller's devices
devicesRouter.get("/devices", requireAuth, async (req, res, next) => {
  try {
    const snap = await db
      .collection("devices")
      .where("userId", "==", req.user!.uid)
      .orderBy("createdAt", "desc")
      .get();
    res.json({ data: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch (e) {
    next(e);
  }
});

// POST /v1/devices/:id/heartbeat — bump lastSeenAt (called periodically by clients)
devicesRouter.post("/devices/:id/heartbeat", requireAuth, async (req, res, next) => {
  try {
    const ref = db.collection("devices").doc(req.params.id);
    const doc = await ref.get();
    if (!doc.exists || doc.data()?.userId !== req.user!.uid) {
      return res.status(404).json({ title: "not_found", status: 404, detail: "Device not found" });
    }
    await ref.update({ lastSeenAt: new Date().toISOString() });
    res.json({ data: { id: req.params.id } });
  } catch (e) {
    next(e);
  }
});
