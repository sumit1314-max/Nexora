"use client";

import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";

interface UserRow {
  id: string;
  email?: string;
  role: string;
  status: string;
  createdAt?: string;
}
interface AiTaskRow {
  id: string;
  userId: string;
  kind: string;
  status: string;
  latencyMs?: number;
  createdAt: string;
}

export default function AdminPage() {
  const { getIdToken } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [aiTasks, setAiTasks] = useState<AiTaskRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const token = await getIdToken();
        const [u, t] = await Promise.all([
          apiFetch<{ data: UserRow[] }>("/v1/admin/users", token),
          apiFetch<{ data: AiTaskRow[] }>("/v1/admin/ai_tasks?limit=20", token),
        ]);
        setUsers(u.data);
        setAiTasks(t.data);
      } catch (e) {
        if (e instanceof ApiError && e.status === 403) setForbidden(true);
        else setError(e instanceof ApiError ? e.detail : "Failed to load admin data");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <Shell>
      <h2>Admin console</h2>
      {loading && <p className="muted">Loading…</p>}
      {forbidden && (
        <div className="error-box">
          You don&apos;t have admin access. Ask an existing admin to grant your account the{" "}
          <code>admin</code> role via <code>POST /v1/auth/roles</code>, then sign out and back in.
        </div>
      )}
      {error && <div className="error-box">{error}</div>}

      {!loading && !forbidden && (
        <>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Users ({users.length})</h3>
            {users.map((u) => (
              <div key={u.id} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                <span>{u.email || u.id}</span>
                <span className="badge">{u.role}</span>
              </div>
            ))}
          </div>

          <div className="card">
            <h3 style={{ marginTop: 0 }}>Recent AI jobs</h3>
            {aiTasks.length === 0 ? (
              <p className="muted">No AI jobs logged yet.</p>
            ) : (
              aiTasks.map((t) => (
                <div key={t.id} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                  <span>
                    {t.kind} · {t.userId.slice(0, 8)}…
                  </span>
                  <span className={`badge ${t.status === "error" ? "revoked" : t.status === "done" ? "granted" : ""}`}>
                    {t.status}
                    {t.latencyMs ? ` · ${t.latencyMs}ms` : ""}
                  </span>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </Shell>
  );
}
