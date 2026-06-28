import { describe, it, expect, vi, beforeEach } from "vitest";
import { auth } from "../config/firebase.js";
import { requireAuth, requireRole } from "./auth.js";

function mockRes() {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe("requireAuth", () => {
  beforeEach(() => {
    vi.mocked(auth.verifyIdToken).mockReset();
  });

  it("rejects a request with no Authorization header", async () => {
    const req: any = { headers: {} };
    const res = mockRes();
    const next = vi.fn();
    await requireAuth(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects an invalid/expired token", async () => {
    vi.mocked(auth.verifyIdToken).mockRejectedValue(new Error("invalid token"));
    const req: any = { headers: { authorization: "Bearer bad-token" } };
    const res = mockRes();
    const next = vi.fn();
    await requireAuth(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("attaches the verified user (with default role) and calls next on success", async () => {
    vi.mocked(auth.verifyIdToken).mockResolvedValue({ uid: "u1", email: "a@b.com" } as any);
    const req: any = { headers: { authorization: "Bearer good-token" } };
    const res = mockRes();
    const next = vi.fn();
    await requireAuth(req, res, next);
    expect(next).toHaveBeenCalledOnce();
    expect(req.user).toEqual({ uid: "u1", email: "a@b.com", role: "end_user", tenantId: undefined });
  });

  it("honors a custom-claim role on the decoded token", async () => {
    vi.mocked(auth.verifyIdToken).mockResolvedValue({ uid: "u2", role: "admin" } as any);
    const req: any = { headers: { authorization: "Bearer good-token" } };
    const res = mockRes();
    const next = vi.fn();
    await requireAuth(req, res, next);
    expect(req.user.role).toBe("admin");
  });
});

describe("requireRole", () => {
  it("rejects when no user is attached", () => {
    const req: any = {};
    const res = mockRes();
    const next = vi.fn();
    requireRole("admin")(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a user without the required role (cross-role denial)", () => {
    const req: any = { user: { uid: "u1", role: "end_user" } };
    const res = mockRes();
    const next = vi.fn();
    requireRole("admin")(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("allows a user with the required role", () => {
    const req: any = { user: { uid: "u1", role: "admin" } };
    const res = mockRes();
    const next = vi.fn();
    requireRole("admin")(req, res, next);
    expect(next).toHaveBeenCalledOnce();
  });

  it("allows any of multiple accepted roles", () => {
    const req: any = { user: { uid: "u1", role: "manager" } };
    const res = mockRes();
    const next = vi.fn();
    requireRole("admin", "manager")(req, res, next);
    expect(next).toHaveBeenCalledOnce();
  });
});
