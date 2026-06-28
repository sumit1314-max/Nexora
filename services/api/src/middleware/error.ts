import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { logger } from "../config/logger.js";

/** RFC-7807 style error responses (blueprint doc 09 §1). */
export class AppError extends Error {
  constructor(
    public status: number,
    public type: string,
    message: string,
    public detail?: unknown
  ) {
    super(message);
  }
}

export function notFound(_req: Request, res: Response) {
  res.status(404).json({
    type: "https://api.nexora.ai/errors/not_found",
    title: "not_found",
    status: 404,
    detail: "Resource not found",
  });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(422).json({
      type: "https://api.nexora.ai/errors/validation",
      title: "validation_failed",
      status: 422,
      errors: err.flatten().fieldErrors,
    });
  }
  if (err instanceof AppError) {
    return res.status(err.status).json({
      type: `https://api.nexora.ai/errors/${err.type}`,
      title: err.type,
      status: err.status,
      detail: err.message,
    });
  }
  logger.error({ err }, "Unhandled error");
  return res.status(500).json({
    type: "https://api.nexora.ai/errors/internal",
    title: "internal_error",
    status: 500,
    detail: "Something went wrong",
  });
}
