import client from "prom-client";
import type { Request, Response, NextFunction } from "express";

/** Prometheus metrics — scraped at GET /metrics (see infrastructure/observability). */
export const registry = new client.Registry();
client.collectDefaultMetrics({ register: registry });

const httpDuration = new client.Histogram({
  name: "nexora_http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route", "status"],
  buckets: [0.05, 0.1, 0.25, 0.5, 1, 2, 4, 8],
  registers: [registry],
});

export const dbDuration = new client.Histogram({
  name: "nexora_db_operation_duration_seconds",
  help: "Firestore/RTDB operation duration",
  labelNames: ["operation", "collection"],
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2],
  registers: [registry],
});

export const aiCost = new client.Counter({
  name: "nexora_ai_cost_usd_total",
  help: "Estimated AI spend (USD) attributed per kind",
  labelNames: ["kind"],
  registers: [registry],
});

/** Express middleware to time requests. */
export function metricsMiddleware(req: Request, res: Response, next: NextFunction) {
  const end = httpDuration.startTimer();
  res.on("finish", () => {
    const route = (req.route?.path as string) || req.path || "unknown";
    end({ method: req.method, route, status: String(res.statusCode) });
  });
  next();
}
