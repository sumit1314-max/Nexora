import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { requireAuth } from "../middleware/auth.js";
import { db } from "../config/firebase.js";

/**
 * Assistant (chat) module — the "ask your second brain" endpoint.
 * Proxies to the Python AI orchestrator, which performs RAG over the user's
 * memories and returns a CITED answer. Anti-hallucination contract: an answer
 * with no supporting memory returns answer=null + reason="no_matching_memory".
 */
export const assistantRouter = Router();

const querySchema = z.object({
  query: z.string().min(1).max(2000),
  filters: z
    .object({
      person: z.string().optional(),
      from: z.string().optional(),
      to: z.string().optional(),
    })
    .optional(),
  speak: z.boolean().default(false),
});

// POST /v1/assistant/query
assistantRouter.post("/assistant/query", requireAuth, async (req, res, next) => {
  try {
    const body = querySchema.parse(req.body);

    const r = await fetch(`${env.AI_ORCHESTRATOR_URL}/v1/assistant/query`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      // The orchestrator scopes ALL retrieval to this userId (tenant isolation).
      body: JSON.stringify({ ...body, userId: req.user!.uid }),
    });

    if (!r.ok) {
      const text = await r.text();
      return res.status(502).json({
        type: "https://api.nexora.ai/errors/upstream",
        title: "ai_orchestrator_error",
        status: 502,
        detail: text.slice(0, 500),
      });
    }
    const data = await r.json();

    // best-effort job log (non-blocking)
    db.collection("ai_tasks")
      .add({
        userId: req.user!.uid,
        kind: "assistant_query",
        status: "done",
        createdAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
      })
      .catch(() => {});

    res.json({ data });
  } catch (e) {
    next(e);
  }
});
