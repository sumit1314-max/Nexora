"use client";

import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";

interface Task {
  id: string;
  title: string;
  owner: string;
  dueAt: string | null;
  status: "open" | "done" | "overdue" | "cancelled";
}

export default function TasksPage() {
  const { getIdToken } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const token = await getIdToken();
      const res = await apiFetch<{ data: Task[] }>("/v1/tasks", token);
      setTasks(res.data);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Failed to load tasks");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function setStatus(id: string, status: "done" | "cancelled" | "open") {
    setBusyId(id);
    setError(null);
    try {
      const token = await getIdToken();
      await apiFetch(`/v1/tasks/${id}`, token, { method: "PATCH", body: JSON.stringify({ status }) });
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Failed to update task");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Shell>
      <h2>Tasks</h2>
      <p className="muted">Action items extracted from your captured conversations.</p>
      {error && <div className="error-box">{error}</div>}
      {loading ? (
        <p className="muted">Loading…</p>
      ) : tasks.length === 0 ? (
        <p className="muted">No tasks yet. Capture a conversation that contains an action item.</p>
      ) : (
        tasks.map((t) => (
          <div className="card" key={t.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <div>
              <div style={{ textDecoration: t.status === "done" || t.status === "cancelled" ? "line-through" : "none" }}>
                {t.title}
              </div>
              <div className="muted">
                owner: {t.owner}
                {t.dueAt ? ` · due ${t.dueAt}` : ""} · <span className="badge">{t.status}</span>
              </div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {t.status === "open" && (
                <>
                  <button className="btn" disabled={busyId === t.id} onClick={() => setStatus(t.id, "done")}>
                    Done
                  </button>
                  <button className="btn btn-secondary" disabled={busyId === t.id} onClick={() => setStatus(t.id, "cancelled")}>
                    Cancel
                  </button>
                </>
              )}
              {t.status !== "open" && (
                <button className="btn btn-secondary" disabled={busyId === t.id} onClick={() => setStatus(t.id, "open")}>
                  Reopen
                </button>
              )}
            </div>
          </div>
        ))
      )}
    </Shell>
  );
}
