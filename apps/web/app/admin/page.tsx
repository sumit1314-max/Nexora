"use client";

import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import Icon from "@/components/Icon";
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
      <div className="page-head">
        <h2>Admin console</h2>
        <div className="sub">Users and AI job activity across the workspace.</div>
      </div>
      {loading && <div className="skeleton" style={{ height: 100 }} />}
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
            <div className="card-row">
              <h3>Users</h3>
              <span className="badge accent">{users.length}</span>
            </div>
            {users.map((u) => (
              <div key={u.id} className="row" style={{ marginTop: 10, marginBottom: 0 }}>
                <span className="icon-tile">
                  <Icon name="users" size={16} />
                </span>
                <span className="grow title">{u.email || u.id}</span>
                <span className="badge">{u.role}</span>
              </div>
            ))}
          </div>

          <div className="card">
            <h3>Recent AI jobs</h3>
            {aiTasks.length === 0 ? (
              <p className="muted mt-sm">No AI jobs logged yet.</p>
            ) : (
              aiTasks.map((t) => (
                <div key={t.id} className="row" style={{ marginTop: 10, marginBottom: 0 }}>
                  <span className="icon-tile">
                    <Icon name="sparkles" size={16} />
                  </span>
                  <div className="grow">
                    <div className="title">{t.kind}</div>
                    <div className="meta">{t.userId.slice(0, 8)}…</div>
                  </div>
                  <span className={`badge ${t.status === "error" ? "danger" : t.status === "done" ? "success" : ""}`}>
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
