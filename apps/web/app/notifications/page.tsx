"use client";

import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import Icon, { type IconName } from "@/components/Icon";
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

const TYPE_ICON: Record<string, IconName> = {
  commitment_due: "handshake",
  ai_task_done: "sparkles",
  system: "bell",
  admin: "shield",
  message: "send",
};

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
      <div className="page-head">
        <h2>Notifications</h2>
        <div className="sub">
          Commitment-due reminders, AI-job updates, system messages. Push delivery (FCM) is deferred for
          MVP — these are the in-app records.
        </div>
      </div>
      {error && <div className="error-box">{error}</div>}
      {loading ? (
        [0, 1].map((i) => <div key={i} className="skeleton" style={{ height: 60, marginBottom: 9 }} />)
      ) : notifs.length === 0 ? (
        <div className="empty">
          <div className="icon-tile accent">
            <Icon name="bell" size={20} />
          </div>
          <h3>No notifications yet</h3>
          <p>You're all caught up.</p>
        </div>
      ) : (
        notifs.map((n) => (
          <div className="row" key={n.id} style={{ alignItems: "flex-start" }}>
            <span className="icon-tile">
              <Icon name={TYPE_ICON[n.type] || "bell"} size={17} />
            </span>
            <div className="grow">
              <div className="card-row">
                <span className="title" style={{ fontWeight: 600 }}>
                  {n.title}
                </span>
                <span className="badge">{n.type.replace("_", " ")}</span>
              </div>
              <p style={{ margin: "5px 0 0", fontSize: 13.5 }}>{n.body}</p>
              <div className="meta">{new Date(n.createdAt).toLocaleString()}</div>
            </div>
          </div>
        ))
      )}
    </Shell>
  );
}
