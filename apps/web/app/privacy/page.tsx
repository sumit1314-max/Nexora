"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Shell from "@/components/Shell";
import Icon from "@/components/Icon";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";
import { useToast } from "@/lib/toast";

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
  const toast = useToast();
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
      toast("Consent granted — capture is now allowed", "success");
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
      toast("Consent revoked", "info");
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
      toast("Export downloaded", "success");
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
      <div className="page-head">
        <h2>Privacy center</h2>
        <div className="sub">Control consent, export your data, or erase it entirely.</div>
      </div>
      {error && <div className="error-box">{error}</div>}

      <div className="card">
        <div className="card-row">
          <h3>Capture consent</h3>
          <Icon name="shield" size={18} className="dim" />
        </div>
        <p className="muted mt-sm">NEXORA refuses to capture audio without an active consent on file (fail-closed).</p>
        {hasActiveSessionConsent ? (
          <span className="badge success mt-sm">Active — capture is allowed</span>
        ) : (
          <>
            <span className="badge danger mt-sm">No active consent — capture is blocked</span>
            <div className="mt-md">
              <button className="btn" onClick={grantSessionConsent} disabled={busy}>
                Grant session consent
              </button>
            </div>
          </>
        )}
      </div>

      <div className="card">
        <h3>Consent history</h3>
        {loading ? (
          <div className="skeleton mt-sm" style={{ height: 40 }} />
        ) : consents.length === 0 ? (
          <p className="muted mt-sm">No consent records yet.</p>
        ) : (
          consents.map((c) => (
            <div key={c.id} className="card-row mt-sm" style={{ paddingBottom: 10, borderBottom: "1px solid var(--border)" }}>
              <div>
                <span style={{ fontWeight: 600, fontSize: 14 }}>{c.scope}</span>{" "}
                <span className={`badge ${c.state === "granted" ? "success" : "danger"}`}>{c.state}</span>
                <div className="meta mt-sm">granted {new Date(c.grantedAt).toLocaleString()}</div>
              </div>
              {c.state === "granted" && (
                <button className="btn btn-secondary btn-sm" onClick={() => revoke(c.id)} disabled={busy}>
                  Revoke
                </button>
              )}
            </div>
          ))
        )}
      </div>

      <div className="card">
        <div className="card-row">
          <h3>Export your data</h3>
          <Icon name="download" size={18} className="dim" />
        </div>
        <p className="muted mt-sm">Download everything NEXORA has stored about you as JSON.</p>
        <button className="btn btn-secondary mt-sm" onClick={exportData} disabled={busy}>
          Export as JSON
        </button>
      </div>

      <div className="card" style={{ borderColor: "var(--danger)" }}>
        <div className="card-row">
          <h3>Delete everything</h3>
          <Icon name="trash" size={18} style={{ color: "var(--danger-text)" }} />
        </div>
        <p className="muted mt-sm">
          Permanently deletes your memories, tasks, commitments, sessions, and recordings. This cannot be
          undone. Your consent and audit history are kept as a compliance record.
        </p>
        {confirmErase ? (
          <div className="flex gap-sm mt-sm">
            <button className="btn btn-danger" onClick={eraseEverything} disabled={busy}>
              {busy ? "Deleting…" : "Yes, delete everything"}
            </button>
            <button className="btn btn-secondary" onClick={() => setConfirmErase(false)} disabled={busy}>
              Cancel
            </button>
          </div>
        ) : (
          <button className="btn btn-danger mt-sm" onClick={() => setConfirmErase(true)}>
            Delete everything
          </button>
        )}
      </div>
    </Shell>
  );
}
