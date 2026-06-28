"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Shell from "@/components/Shell";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";

interface Consent {
  id: string;
  scope: string;
  jurisdiction: string;
  state: "granted" | "revoked";
  grantedAt: string;
  revokedAt: string | null;
}

export default function PrivacyPage() {
  const { getIdToken, signOut } = useAuth();
  const router = useRouter();
  const [consents, setConsents] = useState<Consent[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmErase, setConfirmErase] = useState(false);

  async function loadConsents() {
    setLoading(true);
    try {
      const token = await getIdToken();
      const res = await apiFetch<{ data: Consent[] }>("/v1/consents", token);
      setConsents(res.data);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Failed to load consents");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadConsents();
  }, []);

  const hasActiveSessionConsent = consents.some((c) => c.scope === "session" && c.state === "granted");

  async function grantSessionConsent() {
    setBusy(true);
    setError(null);
    try {
      const token = await getIdToken();
      await apiFetch("/v1/consents", token, {
        method: "POST",
        body: JSON.stringify({ scope: "session", jurisdiction: "unspecified" }),
      });
      await loadConsents();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Failed to grant consent");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    setBusy(true);
    setError(null);
    try {
      const token = await getIdToken();
      await apiFetch(`/v1/consents/${id}/revoke`, token, { method: "POST" });
      await loadConsents();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Failed to revoke consent");
    } finally {
      setBusy(false);
    }
  }

  async function exportData() {
    setBusy(true);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await apiFetch<unknown>("/v1/privacy/export", token);
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "nexora-export.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Export failed");
    } finally {
      setBusy(false);
    }
  }

  async function eraseEverything() {
    setBusy(true);
    setError(null);
    try {
      const token = await getIdToken();
      await apiFetch("/v1/privacy/erase", token, { method: "POST" });
      await signOut();
      router.replace("/login");
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Erasure failed");
      setBusy(false);
    }
  }

  return (
    <Shell>
      <h2>Privacy center</h2>
      {error && <div className="error-box">{error}</div>}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Capture consent</h3>
        <p className="muted">
          NEXORA refuses to capture audio without an active consent on file (fail-closed).
        </p>
        {hasActiveSessionConsent ? (
          <span className="badge granted">Active — capture is allowed</span>
        ) : (
          <>
            <span className="badge revoked">No active consent — capture is blocked</span>
            <div style={{ marginTop: 12 }}>
              <button className="btn" onClick={grantSessionConsent} disabled={busy}>
                Grant session consent
              </button>
            </div>
          </>
        )}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Consent history</h3>
        {loading ? (
          <p className="muted">Loading…</p>
        ) : consents.length === 0 ? (
          <p className="muted">No consent records yet.</p>
        ) : (
          consents.map((c) => (
            <div key={c.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
              <div>
                <strong>{c.scope}</strong>{" "}
                <span className={`badge ${c.state}`}>{c.state}</span>
                <div className="muted">granted {new Date(c.grantedAt).toLocaleString()}</div>
              </div>
              {c.state === "granted" && (
                <button className="btn btn-secondary" onClick={() => revoke(c.id)} disabled={busy}>
                  Revoke
                </button>
              )}
            </div>
          ))
        )}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Export your data</h3>
        <p className="muted">Download everything NEXORA has stored about you as JSON.</p>
        <button className="btn btn-secondary" onClick={exportData} disabled={busy}>
          Export as JSON
        </button>
      </div>

      <div className="card" style={{ borderColor: "var(--danger)" }}>
        <h3 style={{ marginTop: 0 }}>Delete everything</h3>
        <p className="muted">
          Permanently deletes your memories, tasks, commitments, sessions, and recordings. This
          cannot be undone. (Your consent and audit history are kept as a compliance record.)
        </p>
        {confirmErase ? (
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-danger" onClick={eraseEverything} disabled={busy}>
              {busy ? "Deleting…" : "Yes, delete everything"}
            </button>
            <button className="btn btn-secondary" onClick={() => setConfirmErase(false)} disabled={busy}>
              Cancel
            </button>
          </div>
        ) : (
          <button className="btn btn-danger" onClick={() => setConfirmErase(true)}>
            Delete everything
          </button>
        )}
      </div>
    </Shell>
  );
}
