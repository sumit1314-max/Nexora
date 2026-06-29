"use client";

import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import Icon from "@/components/Icon";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";
import { useToast } from "@/lib/toast";

interface Task {
  id: string;
  title: string;
  owner: string;
  dueAt: string | null;
  status: "open" | "done" | "overdue" | "cancelled";
}

export default function TasksPage() {
  const { getIdToken } = useAuth();
  const toast = useToast();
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
      if (status === "done") toast("Task marked done", "success");
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Failed to update task");
    } finally {
      setBusyId(null);
    }
  }

  const open = tasks.filter((t) => t.status === "open");
  const done = tasks.filter((t) => t.status !== "open");

  return (
    <Shell>
      <div className="page-head">
        <h2>Tasks</h2>
        <div className="sub">Action items extracted from your captured conversations.</div>
      </div>
      {error && <div className="error-box">{error}</div>}

      {loading ? (
        [0, 1].map((i) => <div key={i} className="skeleton" style={{ height: 60, marginBottom: 9 }} />)
      ) : tasks.length === 0 ? (
        <div className="empty">
          <div className="icon-tile accent">
            <Icon name="check-square" size={20} />
          </div>
          <h3>No tasks yet</h3>
          <p>Capture a conversation that contains an action item.</p>
        </div>
      ) : (
        <>
          {open.map((t) => (
            <div className="row" key={t.id}>
              <span className="icon-tile">
                <Icon name="check-square" size={17} />
              </span>
              <div className="grow">
                <div className="title">{t.title}</div>
                <div className="meta">
                  owner: {t.owner}
                  {t.dueAt ? ` · due ${new Date(t.dueAt).toLocaleDateString()}` : ""}
                </div>
              </div>
              <button className="btn btn-sm" disabled={busyId === t.id} onClick={() => setStatus(t.id, "done")}>
                Done
              </button>
              <button className="btn btn-ghost btn-sm" disabled={busyId === t.id} onClick={() => setStatus(t.id, "cancelled")}>
                Cancel
              </button>
            </div>
          ))}

          {done.length > 0 && (
            <>
              <h3 className="mt-lg" style={{ marginBottom: 10 }}>
                Completed
              </h3>
              {done.map((t) => (
                <div className="row" key={t.id} style={{ opacity: 0.7 }}>
                  <span className="icon-tile success">
                    <Icon name="check-square" size={17} />
                  </span>
                  <div className="grow">
                    <div className="title strike">{t.title}</div>
                    <div className="meta">
                      owner: {t.owner} · <span className="badge">{t.status}</span>
                    </div>
                  </div>
                  <button className="btn btn-ghost btn-sm" disabled={busyId === t.id} onClick={() => setStatus(t.id, "open")}>
                    Reopen
                  </button>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </Shell>
  );
}
