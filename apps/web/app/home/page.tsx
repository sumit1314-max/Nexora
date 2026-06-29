"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Shell from "@/components/Shell";
import Icon, { type IconName } from "@/components/Icon";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";

interface Stats {
  openTasks: number;
  openCommitments: number;
  memoriesThisWeek: number;
  sessions: number;
}
interface Memory {
  id: string;
  type: string;
  title: string;
  createdAt: string;
  payload?: { kind?: string };
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

const KIND_ICON: Record<string, IconName> = {
  task: "check-square",
  commitment: "handshake",
  meeting_summary: "file-text",
  decision: "sparkles",
  fact: "brain",
};

export default function HomePage() {
  const { user, getIdToken } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await getIdToken();
        const [s, m] = await Promise.all([
          apiFetch<{ data: Stats }>("/v1/stats", token),
          apiFetch<{ data: Memory[] }>("/v1/memories?limit=6", token),
        ]);
        setStats(s.data);
        setRecent(m.data);
      } catch {
        // Home is best-effort; the backend indicator surfaces real outages.
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const name = user?.email?.split("@")[0] ?? "there";
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  const statCards = [
    { label: "Open tasks", value: stats?.openTasks, accent: "" },
    { label: "Open commitments", value: stats?.openCommitments, accent: "warning" },
    { label: "Memories this week", value: stats?.memoriesThisWeek, accent: "" },
    { label: "Sessions", value: stats?.sessions, accent: "" },
  ];

  return (
    <Shell>
      <div className="page-head">
        <h2>
          {greeting()}, {name}
        </h2>
        <div className="sub">{today} — here is what your second brain is holding.</div>
      </div>

      <div className="grid-stats mt-md">
        {statCards.map((c) => (
          <div className="stat-card" key={c.label}>
            <div className="label">{c.label}</div>
            <div className="value" style={c.accent === "warning" && c.value ? { color: "var(--warning-text)" } : {}}>
              {loading ? <span className="skeleton" style={{ display: "inline-block", width: 30, height: 26 }} /> : c.value ?? 0}
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-md mt-lg" style={{ flexWrap: "wrap" }}>
        <button className="btn" style={{ flex: 1, minWidth: 200, padding: "14px 18px" }} onClick={() => router.push("/capture")}>
          <Icon name="mic" size={18} />
          Start capturing
        </button>
        <button className="btn btn-secondary" style={{ flex: 1, minWidth: 200, padding: "14px 18px" }} onClick={() => router.push("/ask")}>
          <Icon name="sparkles" size={18} />
          Ask your second brain
        </button>
      </div>

      <h3 className="mt-lg" style={{ marginBottom: 12 }}>
        Recent activity
      </h3>
      {loading ? (
        [0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 56, marginBottom: 9 }} />)
      ) : recent.length === 0 ? (
        <div className="empty">
          <div className="icon-tile accent">
            <Icon name="mic" size={20} />
          </div>
          <h3>Nothing captured yet</h3>
          <p>Start a capture session and your memories, tasks, and commitments will show up here.</p>
        </div>
      ) : (
        recent.map((m) => {
          const kind = m.payload?.kind || m.type;
          return (
            <div className="row" key={m.id}>
              <span className="icon-tile">
                <Icon name={KIND_ICON[kind] || "brain"} size={17} />
              </span>
              <div className="grow">
                <div className="title">{m.title}</div>
                <div className="meta">
                  {kind.replace("_", " ")} · {new Date(m.createdAt).toLocaleString()}
                </div>
              </div>
            </div>
          );
        })
      )}
    </Shell>
  );
}
