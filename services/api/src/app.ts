import express from "express";
import helmet from "helmet";
import cors from "cors";
import pinoHttp from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { registry, metricsMiddleware } from "./observability/metrics.js";
import { errorHandler, notFound } from "./middleware/error.js";
import { authRouter } from "./modules/auth.js";
import { usersRouter } from "./modules/users.js";
import { memoryRouter } from "./modules/memory.js";
import { assistantRouter } from "./modules/assistant.js";
import { notificationsRouter } from "./modules/notifications.js";
import { sessionsRouter } from "./modules/sessions.js";
import { privacyRouter } from "./modules/privacy.js";
import { adminRouter } from "./modules/admin.js";
import { devicesRouter } from "./modules/devices.js";
import { statsRouter } from "./modules/stats.js";

/** Loopback origins (any port) are always allowed in addition to the
 * configured CORS_ORIGINS allow-list. This is what lets the desktop app's
 * embedded static server (a random port on every launch — see
 * apps/desktop/main.js) reach the API without coordinating a fixed port:
 * any 127.0.0.1/localhost origin is inherently local-machine-only, so
 * widening the allow-list to "any loopback port" doesn't expose anything
 * to the network. Requests with no Origin header (curl, server-to-server)
 * are allowed too — CORS only governs browser-enforced cross-origin reads. */
function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  if (env.corsOrigins.includes(origin)) return true;
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: (origin, callback) => callback(null, isAllowedOrigin(origin)), credentials: true }));
  // Raw audio chunk uploads (audio/* bodies) bypass the JSON parser.
  app.use("/v1/sessions/:id/segments", express.raw({ type: "*/*", limit: "25mb" }));
  app.use(express.json({ limit: "1mb" }));
  app.use(pinoHttp({ logger }));
  app.use(metricsMiddleware);

  // health & metrics (no auth)
  app.get("/health", (_req, res) => res.json({ status: "ok", service: "api", ts: Date.now() }));
  app.get("/metrics", async (_req, res) => {
    res.set("Content-Type", registry.contentType);
    res.end(await registry.metrics());
  });

  // v1 API
  app.use("/v1/auth", authRouter);
  app.use("/v1", usersRouter);          // /v1/me
  app.use("/v1", memoryRouter);         // /v1/memories, /v1/commitments, /v1/tasks/:id
  app.use("/v1", sessionsRouter);       // /v1/sessions*
  app.use("/v1", assistantRouter);      // /v1/assistant/query
  app.use("/v1", notificationsRouter);  // /v1/notifications*
  app.use("/v1", privacyRouter);        // /v1/consents*, /v1/privacy/*
  app.use("/v1", adminRouter);          // /v1/admin/*
  app.use("/v1", devicesRouter);        // /v1/devices*
  app.use("/v1", statsRouter);          // /v1/stats

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
