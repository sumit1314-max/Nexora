import type { Request, Response, NextFunction } from "express";
import { auth } from "../config/firebase.js";

export type Role =
  | "end_user"
  | "admin"
  | "manager"
  | "product_owner"
  | "developer"
  | "guardian"
  | "vendor";

export interface AuthedUser {
  uid: string;
  email?: string;
  role: Role;
  tenantId?: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthedUser;
    }
  }
}

/**
 * Verify the Firebase ID token and attach the user (with custom-claim role).
 * Defense-in-depth: Firestore/RTDB security rules also enforce ownership for
 * any client-direct access (see infrastructure/firebase/firestore.rules).
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return problem(res, 401, "unauthorized", "Missing bearer token");

    const decoded = await auth.verifyIdToken(token);
    req.user = {
      uid: decoded.uid,
      email: decoded.email,
      role: (decoded.role as Role) || "end_user",
      tenantId: decoded.tenantId as string | undefined,
    };
    next();
  } catch {
    return problem(res, 401, "unauthorized", "Invalid or expired token");
  }
}

/** Role gate. Usage: router.post("/x", requireAuth, requireRole("admin"), handler) */
export function requireRole(...allowed: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return problem(res, 401, "unauthorized", "Not authenticated");
    if (!allowed.includes(req.user.role)) {
      return problem(res, 403, "forbidden", `Requires role: ${allowed.join(" | ")}`);
    }
    next();
  };
}

function problem(res: Response, status: number, type: string, detail: string) {
  return res.status(status).json({
    type: `https://api.nexora.ai/errors/${type}`,
    title: type,
    status,
    detail,
  });
}
