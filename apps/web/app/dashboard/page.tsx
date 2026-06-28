"use client";

import { useEffect, useState, type FormEvent } from "react";
import Shell from "@/components/Shell";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";

interface Citation {
  memory_id: string;
  segment_id: string | null;
  occurred_at: string | null;
  speaker: string | null;
}
interface AssistantAnswer {
  answer: string | null;
  citations: Citation[];
  confidence: number;
  reason: string | null;
}
interface Memory {
  id: string;
  type: string;
  title: string;
  body: string;
  createdAt: string;
  confidence?: number;
  salience?: number;
}

export default function DashboardPage() {
  const { getIdToken } = useAuth();
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<AssistantAnswer | null>(null);
  const [asking, setAsking] = useState(false);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loadingMemories, setLoadingMemories] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadMemories() {
    setLoadingMemories(true);
    try {
      const token = await getIdToken();
      const res = await apiFetch<{ data: Memory[] }>("/v1/memories?limit=20", token);
      setMemories(res.data);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Failed to load memories");
    } finally {
      setLoadingMemories(false);
    }
  }

  useEffect(() => {
    loadMemories();
  }, []);

  async function onAsk(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setAsking(true);
    setError(null);
    setAnswer(null);
    try {
      const token = await getIdToken();
      const res = await apiFetch<{ data: AssistantAnswer }>("/v1/assistant/query", token, {
        method: "POST",
        body: JSON.stringify({ query }),
      });
      setAnswer(res.data);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Query failed");
    } finally {
      setAsking(false);
    }
  }

  return (
    <Shell>
      <h2>Ask your second brain</h2>
      <form onSubmit={onAsk} className="card" style={{ display: "flex", gap: 8 }}>
        <input
          className="input"
          placeholder="What did I promise? What did they say about the report?"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="btn" type="submit" disabled={asking}>
          {asking ? "Asking…" : "Ask"}
        </button>
      </form>

      {error && <div className="error-box">{error}</div>}

      {answer && (
        <div className="card">
          {answer.answer ? (
            <>
              <p>{answer.answer}</p>
              <div className="muted">
                Confidence: {(answer.confidence * 100).toFixed(0)}% · {answer.citations.length} source
                {answer.citations.length === 1 ? "" : "s"}
              </div>
            </>
          ) : (
            <p className="muted">
              No matching memory found
              {answer.reason ? ` (${answer.reason})` : ""}. NEXORA never guesses — it only answers from
              what you've actually captured.
            </p>
          )}
        </div>
      )}

      <h2>Recent memories</h2>
      {loadingMemories ? (
        <p className="muted">Loading…</p>
      ) : memories.length === 0 ? (
        <p className="muted">No memories yet. Capture a conversation to get started.</p>
      ) : (
        memories.map((m) => (
          <div className="card" key={m.id}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <strong>{m.title}</strong>
              <span className="badge">{m.type}</span>
            </div>
            <p className="muted" style={{ marginBottom: 0 }}>
              {new Date(m.createdAt).toLocaleString()}
            </p>
          </div>
        ))
      )}
    </Shell>
  );
}
