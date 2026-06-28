import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { db } from "../config/firebase.js";
import { env } from "../config/env.js";
import { requireAuth } from "../middleware/auth.js";
import { dbDuration } from "../observability/metrics.js";
import { saveAudioChunk } from "../lib/storage.js";
import { logger } from "../config/logger.js";
import { activeConsentId } from "./privacy.js";

/**
 * Capture pipeline (Phase 1.4): session lifecycle + per-chunk audio upload +
 * segment write. STT runs synchronously against the orchestrator so the
 * segment is written with text in one round trip; extraction (1.6) runs as a
 * non-blocking follow-up call so the upload response isn't held up by LLM
 * latency.
 */
export const sessionsRouter = Router();

const SESSION_MODES = ["full", "transcript_only", "no_storage", "private"] as const;

// POST /v1/sessions — start a capture session. Requires an active 'session'
// scope consent (granted via POST /v1/consents) — capture without consent on
// file is refused (fail-closed), per Phase 1.11.
sessionsRouter.post("/sessions", requireAuth, async (req, res, next) => {
  try {
    const { mode, deviceId } = z
      .object({
        mode: z.enum(SESSION_MODES).default("full"),
        deviceId: z.string().optional(),
      })
      .parse(req.body ?? {});

    const consentId = mode === "private" ? null : await activeConsentId(req.user!.uid, "session");
    if (mode !== "private" && !consentId) {
      return res.status(403).json({
        title: "consent_required",
        status: 403,
        detail: "No active 'session' consent on file. Grant one via POST /v1/consents before capturing.",
      });
    }

    const ref = db.collection("sessions").doc();
    const now = new Date().toISOString();
    await ref.set({
      userId: req.user!.uid,
      deviceId: deviceId ?? null,
      mode,
      startedAt: now,
      endedAt: null,
      consentId,
      locationLabel: null,
      createdAt: now,
    });

    res.status(201).json({ data: { id: ref.id, mode, startedAt: now } });
  } catch (e) {
    next(e);
  }
});

// POST /v1/sessions/:id/end
sessionsRouter.post("/sessions/:id/end", requireAuth, async (req, res, next) => {
  try {
    const ref = db.collection("sessions").doc(req.params.id);
    const doc = await ref.get();
    if (!doc.exists || doc.data()?.userId !== req.user!.uid) {
      return res.status(404).json({ title: "not_found", status: 404, detail: "Session not found" });
    }
    const endedAt = new Date().toISOString();
    await ref.update({ endedAt });
    res.json({ data: { id: req.params.id, endedAt } });
  } catch (e) {
    next(e);
  }
});

// GET /v1/sessions — list the caller's sessions
sessionsRouter.get("/sessions", requireAuth, async (req, res, next) => {
  try {
    const snap = await db
      .collection("sessions")
      .where("userId", "==", req.user!.uid)
      .orderBy("startedAt", "desc")
      .limit(50)
      .get();
    res.json({ data: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch (e) {
    next(e);
  }
});

// POST /v1/sessions/:id/segments — upload one raw audio chunk (mode='private'
// skips capture entirely; 'no_storage' transcribes but discards the audio).
sessionsRouter.post(
  "/sessions/:id/segments",
  requireAuth,
  async (req, res, next) => {
    try {
      const sessionRef = db.collection("sessions").doc(req.params.id);
      const sessionDoc = await sessionRef.get();
      if (!sessionDoc.exists || sessionDoc.data()?.userId !== req.user!.uid) {
        return res.status(404).json({ title: "not_found", status: 404, detail: "Session not found" });
      }
      const session = sessionDoc.data()!;
      if (session.mode === "private") {
        return res.status(403).json({
          title: "capture_disabled",
          status: 403,
          detail: "Session mode is 'private' — capture is not permitted.",
        });
      }

      const audio = req.body as Buffer;
      if (!Buffer.isBuffer(audio) || audio.length === 0) {
        return res.status(400).json({ title: "bad_request", status: 400, detail: "Empty audio body" });
      }

      const { speakerLabel, startMs, endMs, lang } = z
        .object({
          speakerLabel: z.string().optional(),
          startMs: z.coerce.number().default(0),
          endMs: z.coerce.number().default(0),
          lang: z.string().optional(),
        })
        .parse(req.query);

      const segmentId = randomUUID();

      // Transcribe via the AI orchestrator (Deepgram-backed) before writing
      // the segment, so the segment record always has text in one step.
      const sttResp = await fetch(`${env.AI_ORCHESTRATOR_URL}/v1/stt/transcribe${lang ? `?language=${lang}` : ""}`, {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: new Uint8Array(audio),
      });
      if (!sttResp.ok) {
        throw new Error(`orchestrator STT failed: ${sttResp.status} ${await sttResp.text()}`);
      }
      const transcript = (await sttResp.json()) as { text: string; confidence: number; language: string };

      let chunkRef: string | null = null;
      if (session.mode !== "no_storage") {
        const stored = await saveAudioChunk(req.user!.uid, req.params.id, segmentId, audio);
        chunkRef = stored.ref;
      }

      const end = dbDuration.startTimer({ operation: "write", collection: "segments" });
      const now = new Date().toISOString();
      await sessionRef.collection("segments").doc(segmentId).set({
        sessionId: req.params.id,
        userId: req.user!.uid,
        chunkRef,
        speakerLabel: speakerLabel ?? null,
        text: transcript.text,
        lang: transcript.language,
        startMs,
        endMs,
        confidence: transcript.confidence,
        createdAt: now,
      });
      end();

      res.status(201).json({
        data: { id: segmentId, text: transcript.text, confidence: transcript.confidence },
      });

      // Non-blocking: extract memories/tasks/commitments from this segment.
      // Doesn't hold up the upload response; failures are logged, not thrown.
      if (transcript.text.trim()) {
        triggerExtraction(req.user!.uid, req.params.id, segmentId, transcript.text);
      }
    } catch (e) {
      logger.error({ err: e }, "segment upload failed");
      next(e);
    }
  }
);

// POST /v1/sessions/:id/summarize — generate a meeting summary from all of
// the session's segments (synchronous; user explicitly requests this, unlike
// per-chunk extraction which runs in the background).
sessionsRouter.post("/sessions/:id/summarize", requireAuth, async (req, res, next) => {
  try {
    const sessionRef = db.collection("sessions").doc(req.params.id);
    const sessionDoc = await sessionRef.get();
    if (!sessionDoc.exists || sessionDoc.data()?.userId !== req.user!.uid) {
      return res.status(404).json({ title: "not_found", status: 404, detail: "Session not found" });
    }

    const segSnap = await sessionRef.collection("segments").orderBy("startMs", "asc").get();
    const segments = segSnap.docs
      .map((d) => ({ id: d.id, text: d.data().text as string, speaker: d.data().speakerLabel as string | null }))
      .filter((s) => s.text?.trim());

    if (segments.length === 0) {
      return res.status(400).json({
        title: "no_transcript",
        status: 400,
        detail: "This session has no transcribed segments to summarize.",
      });
    }

    const startedAt = Date.now();
    const r = await fetch(`${env.AI_ORCHESTRATOR_URL}/v1/summarize`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId: req.user!.uid, sessionId: req.params.id, segments }),
    });
    if (!r.ok) {
      throw new Error(`orchestrator summarize failed: ${r.status} ${await r.text()}`);
    }
    const summary = (await r.json()) as {
      summary: string | null;
      keyPoints: string[];
      decisions: string[];
      actionItems: string[];
      segmentIds: string[];
      memoryId: string | null;
    };

    if (summary.summary) {
      await sessionRef.set({ summary, summarizedAt: new Date().toISOString() }, { merge: true });
    }

    await db.collection("ai_tasks").add({
      userId: req.user!.uid,
      kind: "summary",
      status: "done",
      input: { sessionId: req.params.id, segmentCount: segments.length },
      result: { hasSummary: Boolean(summary.summary) },
      latencyMs: Date.now() - startedAt,
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    });

    res.json({ data: summary });
  } catch (e) {
    next(e);
  }
});

async function triggerExtraction(userId: string, sessionId: string, segmentId: string, text: string) {
  const startedAt = Date.now();
  try {
    const r = await fetch(`${env.AI_ORCHESTRATOR_URL}/v1/extract`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        userId,
        sessionId,
        segments: [{ id: segmentId, text }],
      }),
    });
    if (!r.ok) throw new Error(`orchestrator extract failed: ${r.status} ${await r.text()}`);
    const result = (await r.json()) as { items: unknown[] };

    await db.collection("ai_tasks").add({
      userId,
      kind: "extraction",
      status: "done",
      input: { sessionId, segmentId },
      result: { itemCount: result.items.length },
      latencyMs: Date.now() - startedAt,
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    });
  } catch (e) {
    logger.error({ err: e, sessionId, segmentId }, "extraction failed");
    await db
      .collection("ai_tasks")
      .add({
        userId,
        kind: "extraction",
        status: "error",
        input: { sessionId, segmentId },
        result: { error: e instanceof Error ? e.message : String(e) },
        latencyMs: Date.now() - startedAt,
        createdAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
      })
      .catch(() => {});
  }
}
