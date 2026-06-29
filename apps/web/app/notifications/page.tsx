"use client";

import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";

interface Notif {
  id: string;
  type: string;
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
}

export default function NotificationsPage() {
  const { getIdToken } = useAuth();
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const token = await getIdToken();
        const res = await apiFetch<{ data: Notif[] }>("/v1/notifications", token);
        setNotifs(res.data);
      } catch (e) {
        setError(e instanceof ApiError ? e.detail : "Failed to load notifications");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <Shell>
      <h2>Notifications</h2>
      <p className="muted">
        In-app notifications (commitment-due reminders, AI-job updates, system messages). Push
        delivery (FCM) is deferred for MVP — these are the in-app records.
      </p>
      {error && <div className="error-box">{error}</div>}
      {loading ? (
        <p className="muted">Loading…</p>
      ) : notifs.length === 0 ? (
        <p className="muted">No notifications yet.</p>
      ) : (
        notifs.map((n) => (
          <div className="card" key={n.id}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <strong>{n.title}</strong>
              <span className="badge">{n.type}</span>
            </div>
            <p style={{ margin: "6px 0" }}>{n.body}</p>
            <div className="muted">{new Date(n.createdAt).toLocaleString()}</div>
          </div>
        ))
      )}
    </Shell>
  );
}
