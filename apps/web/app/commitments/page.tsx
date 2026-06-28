"use client";

import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";

interface Commitment {
  id: string;
  text: string;
  promisor: string;
  promisee: string | null;
  dueAt: string | null;
  status: string;
}

export default function CommitmentsPage() {
  const { getIdToken } = useAuth();
  const [commitments, setCommitments] = useState<Commitment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const token = await getIdToken();
        const res = await apiFetch<{ data: Commitment[] }>("/v1/commitments?status=open", token);
        setCommitments(res.data);
      } catch (e) {
        setError(e instanceof ApiError ? e.detail : "Failed to load commitments");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <Shell>
      <h2>What did I promise?</h2>
      {error && <div className="error-box">{error}</div>}
      {loading ? (
        <p className="muted">Loading…</p>
      ) : commitments.length === 0 ? (
        <p className="muted">No open commitments. Nothing owed — yet.</p>
      ) : (
        commitments.map((c) => (
          <div className="card" key={c.id}>
            <p style={{ marginTop: 0 }}>{c.text}</p>
            <div className="muted">
              {c.promisor} → {c.promisee || "unspecified"}
              {c.dueAt ? ` · due ${c.dueAt}` : ""}
            </div>
          </div>
        ))
      )}
    </Shell>
  );
}
