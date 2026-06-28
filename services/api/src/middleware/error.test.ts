import { describe, it, expect, vi } from "vitest";
import { ZodError, z } from "zod";
import { AppError, errorHandler, notFound } from "./error.js";

function mockRes() {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe("notFound", () => {
  it("returns an RFC-7807 404 envelope", () => {
    const res = mockRes();
    notFound({} as any, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ status: 404, title: "not_found" })
    );
  });
});

describe("errorHandler", () => {
  it("maps ZodError to 422 with field errors", () => {
    const schema = z.object({ name: z.string() });
    const result = schema.safeParse({});
    expect(result.success).toBe(false);
    const res = mockRes();
    errorHandler((result as { error: ZodError }).error, {} as any, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(422);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ status: 422, title: "validation_failed" })
    );
  });

  it("maps AppError to its declared status/type", () => {
    const res = mockRes();
    errorHandler(new AppError(403, "consent_required", "No consent on file"), {} as any, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ status: 403, title: "consent_required", detail: "No consent on file" })
    );
  });

  it("maps unknown errors to a generic 500 without leaking internals", () => {
    const res = mockRes();
    errorHandler(new Error("db connection string: postgres://secret"), {} as any, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(500);
    const payload = res.json.mock.calls[0][0];
    expect(payload.detail).not.toContain("secret");
  });
});
