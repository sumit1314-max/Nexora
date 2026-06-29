"use client";

import { useEffect, useMemo, useState } from "react";
import Shell from "@/components/Shell";
import Icon, { type IconName } from "@/components/Icon";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";

interface Memory {
  id: string;
  type: string;
  title: string;
  body: string;
  createdAt: string;
  salience?: number;
  payload?: { kind?: string };
}

const TYPES = [
  { value: "", label: "All" },
  { value: "task", label: "Tasks" },
  { value: "episodic", label: "Episodic" },
  { value: "semantic", label: "Semantic" },
  { value: "relationship", label: "Relationship" },
  { value: "habit", label: "Habit" },
];

const KIND_ICON: Record<string, IconName> = {
  task: "check-square",
  commitment: "handshake",
  meeting_summary: "file-text",
  decision: "sparkles",
  fact: "brain",
};

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yest = new Date();
  yest.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yest.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

export default function TimelinePage() {
  const { getIdToken } = useAuth();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [type, setType] = useState("");
  const [search, setSearch] = useState("");

  async function load(t: string) {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await apiFetch<{ data: Memory[] }>(`/v1/memories?limit=100${t ? `&type=${t}` : ""}`, token);
      setMemories(res.data);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Failed to load memories");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(type);
  }, [type]);

  const grouped = useMemo(() => {
    const filtered = search.trim()
      ? memories.filter((m) => `${m.title} ${m.body}`.toLowerCase().includes(search.toLowerCase()))
      : memories;
    const groups = new Map<string, Memory[]>();
    for (const m of filtered) {
      const day = dayLabel(m.createdAt);
      groups.set(day, [...(groups.get(day) || []), m]);
    }
    return Array.from(groups.entries());
  }, [memories, search]);

  return (
    <Shell>
      <div className="page-head">
        <h2>Timeline</h2>
        <div className="sub">Everything your second brain has captured, in order.</div>
      </div>

      <div className="flex gap-sm mt-md" style={{ position: "relative" }}>
        <Icon name="search" size={16} className="dim" style={{ position: "absolute", left: 14, top: 13 }} />
        <input
          className="input"
          style={{ paddingLeft: 38 }}
          placeholder="Search memories…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="flex gap-sm mt-md" style={{ flexWrap: "wrap" }}>
        {TYPES.map((t) => (
          <button key={t.value} className={`chip ${type === t.value ? "active" : ""}`} onClick={() => setType(t.value)}>
            {t.label}
          </button>
        ))}
      </div>

      {error && <div className="error-box mt-md">{error}</div>}

      {loading ? (
        <div className="mt-lg">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton" style={{ height: 56, marginBottom: 9 }} />
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <div className="empty">
          <div className="icon-tile accent">
            <Icon name="timeline" size={20} />
          </div>
          <h3>No memories yet</h3>
          <p>Capture a conversation and it will appear here, organized by day.</p>
        </div>
      ) : (
        grouped.map(([day, items]) => (
          <div key={day}>
            <div className="tl-day">{day}</div>
            {items.map((m) => {
              const kind = m.payload?.kind || m.type;
              return (
                <div className="row" key={m.id}>
                  <span className="icon-tile">
                    <Icon name={KIND_ICON[kind] || "brain"} size={17} />
                  </span>
                  <div className="grow">
                    <div className="title">{m.title}</div>
                    <div className="meta">
                      {kind.replace("_", " ")} · {new Date(m.createdAt).toLocaleTimeString()}
                      {typeof m.salience === "number" && ` · salience ${Math.round(m.salience * 100)}%`}
                    </div>
                  </div>
                  <span className="badge">{m.type}</span>
                </div>
              );
            })}
          </div>
        ))
      )}
    </Shell>
  );
}
