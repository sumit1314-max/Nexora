"use client";

import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import Icon from "@/components/Icon";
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
      <div className="page-head">
        <h2>What did I promise?</h2>
        <div className="sub">Commitments extracted from your captured conversations.</div>
      </div>
      {error && <div className="error-box">{error}</div>}
      {loading ? (
        [0, 1].map((i) => <div key={i} className="skeleton" style={{ height: 60, marginBottom: 9 }} />)
      ) : commitments.length === 0 ? (
        <div className="empty">
          <div className="icon-tile accent">
            <Icon name="handshake" size={20} />
          </div>
          <h3>Nothing owed — yet</h3>
          <p>No open commitments right now.</p>
        </div>
      ) : (
        commitments.map((c) => (
          <div className="row" key={c.id}>
            <span className="icon-tile">
              <Icon name="handshake" size={17} />
            </span>
            <div className="grow">
              <div className="title">{c.text}</div>
              <div className="meta">
                {c.promisor} → {c.promisee || "unspecified"}
                {c.dueAt ? ` · due ${new Date(c.dueAt).toLocaleDateString()}` : ""}
              </div>
            </div>
          </div>
        ))
      )}
    </Shell>
  );
}
