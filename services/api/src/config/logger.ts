import pino from "pino";

/**
 * Structured JSON logger with PII redaction.
 * NEVER log transcript/memory content at info level (blueprint doc 04 §7).
 */
export const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "*.password",
      "*.idToken",
      "*.text",        // transcript text
      "*.body",        // memory body
      "*.transcript",
    ],
    censor: "[redacted]",
  },
});
