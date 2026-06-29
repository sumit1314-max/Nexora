"use client";

import { useEffect, useRef, useState } from "react";
import Shell from "@/components/Shell";
import Icon from "@/components/Icon";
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
interface ChatMessage {
  id: number;
  role: "user" | "bot";
  text: string;
  citations?: Citation[];
  confidence?: number;
  noAnswer?: boolean;
}
interface MemoryDetail {
  id: string;
  title: string;
  body: string;
  type: string;
  occurredAt: string | null;
}

const SUGGESTIONS = ["What did I promise?", "What do I need to do?", "What did they say about the report?"];

export default function AskPage() {
  const { getIdToken } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [query, setQuery] = useState("");
  const [asking, setAsking] = useState(false);
  const [openMemory, setOpenMemory] = useState<MemoryDetail | null>(null);
  const [memoryLoading, setMemoryLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function ask(text: string) {
    if (!text.trim() || asking) return;
    const userMsg: ChatMessage = { id: Date.now(), role: "user", text };
    setMessages((m) => [...m, userMsg]);
    setQuery("");
    setAsking(true);
    try {
      const token = await getIdToken();
      const res = await apiFetch<{ data: AssistantAnswer }>("/v1/assistant/query", token, {
        method: "POST",
        body: JSON.stringify({ query: text }),
      });
      const a = res.data;
      setMessages((m) => [
        ...m,
        {
          id: Date.now() + 1,
          role: "bot",
          text: a.answer || `No matching memory found${a.reason ? ` (${a.reason})` : ""}. NEXORA never guesses — it only answers from what you've actually captured.`,
          citations: a.citations,
          confidence: a.confidence,
          noAnswer: !a.answer,
        },
      ]);
    } catch (e) {
      setMessages((m) => [
        ...m,
        { id: Date.now() + 1, role: "bot", text: e instanceof ApiError ? e.detail : "Something went wrong asking that.", noAnswer: true },
      ]);
    } finally {
      setAsking(false);
    }
  }

  async function openCitation(memoryId: string) {
    setMemoryLoading(true);
    setOpenMemory(null);
    try {
      const token = await getIdToken();
      const res = await apiFetch<{ data: MemoryDetail[] }>("/v1/memories?limit=100", token);
      const found = res.data.find((m) => m.id === memoryId);
      setOpenMemory(found || { id: memoryId, title: "Memory", body: "Details unavailable.", type: "", occurredAt: null });
    } catch {
      setOpenMemory({ id: memoryId, title: "Memory", body: "Could not load this memory.", type: "", occurredAt: null });
    } finally {
      setMemoryLoading(false);
    }
  }

  return (
    <Shell>
      <div className="page-head">
        <h2>Ask your second brain</h2>
        <div className="sub">Answers are cited from what you've actually captured — never guessed.</div>
      </div>

      {messages.length === 0 && (
        <div className="flex gap-sm mt-md" style={{ flexWrap: "wrap" }}>
          {SUGGESTIONS.map((s) => (
            <button key={s} className="chip" onClick={() => ask(s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="chat-scroll mt-lg">
        {messages.map((m) => (
          <div key={m.id} className={`bubble ${m.role}`}>
            <div>{m.text}</div>
            {!!m.citations?.length && (
              <div className="mt-sm">
                {m.citations.map((c, i) => (
                  <button key={c.memory_id} className="cite-chip" onClick={() => openCitation(c.memory_id)}>
                    <Icon name="quote" size={12} />
                    Source {i + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {asking && (
          <div className="bubble bot">
            <span className="skeleton" style={{ width: 120, height: 14, display: "inline-block" }} />
          </div>
        )}
        <div ref={scrollRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(query);
        }}
        className="flex gap-sm"
        style={{ position: "sticky", bottom: 0 }}
      >
        <input
          className="input"
          placeholder="What did I promise? What did they say about the report?"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="btn btn-icon" type="submit" disabled={asking} aria-label="Ask">
          <Icon name="send" size={18} />
        </button>
      </form>

      {(openMemory || memoryLoading) && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}
          onClick={() => setOpenMemory(null)}
        >
          <div className="card" style={{ width: 420, maxWidth: "90%" }} onClick={(e) => e.stopPropagation()}>
            {memoryLoading ? (
              <span className="skeleton" style={{ display: "block", height: 60 }} />
            ) : (
              <>
                <div className="card-row">
                  <h3>{openMemory!.title}</h3>
                  <span className="badge accent">{openMemory!.type}</span>
                </div>
                <p className="mt-sm" style={{ fontSize: 14 }}>
                  {openMemory!.body}
                </p>
                {openMemory!.occurredAt && <div className="muted mt-sm">{new Date(openMemory!.occurredAt).toLocaleString()}</div>}
                <button className="btn btn-secondary btn-sm mt-md" onClick={() => setOpenMemory(null)}>
                  Close
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </Shell>
  );
}
