"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, pingBackend } from "@/lib/api";

const LINKS = [
  { href: "/dashboard", label: "Memories" },
  { href: "/capture", label: "Capture" },
  { href: "/tasks", label: "Tasks" },
  { href: "/commitments", label: "Commitments" },
  { href: "/notifications", label: "Notifications" },
  { href: "/privacy", label: "Privacy" },
];

function BackendStatus() {
  const [online, setOnline] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    const check = async () => {
      const ok = await pingBackend();
      if (active) setOnline(ok);
    };
    check();
    const id = setInterval(check, 5000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const color = online == null ? "var(--text-dim)" : online ? "var(--success)" : "var(--danger)";
  const label = online == null ? "Checking…" : online ? "Backend online" : "Backend offline";
  return (
    <div className="muted" style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }} title={label}>
      <span style={{ width: 8, height: 8, borderRadius: 999, background: color, display: "inline-block" }} />
      {label}
    </div>
  );
}

export default function Shell({ children }: { children: ReactNode }) {
  const { user, role, loading, signOut, getIdToken } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const profileEnsured = useRef<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  // Ensures the users/{uid} profile doc exists (GET /v1/me lazily creates it
  // on first access) — without this, a signed-in user is invisible to admin.
  useEffect(() => {
    if (!user || profileEnsured.current === user.uid) return;
    profileEnsured.current = user.uid;
    getIdToken().then((token) => apiFetch("/v1/me", token).catch(() => {}));
  }, [user, getIdToken]);

  if (loading || !user) {
    return <div className="center-screen muted">Loading…</div>;
  }

  const links = role === "admin" ? [...LINKS, { href: "/admin", label: "Admin" }] : LINKS;

  return (
    <div className="layout">
      <nav className="nav">
        <div className="nav-brand">NEXORA</div>
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={`nav-link ${pathname === l.href ? "active" : ""}`}>
            {l.label}
          </Link>
        ))}
        <div style={{ flex: 1 }} />
        <BackendStatus />
        <div className="muted" style={{ marginBottom: 8, wordBreak: "break-all" }}>
          {user.email}
        </div>
        <button className="btn btn-secondary" onClick={() => signOut()}>
          Sign out
        </button>
      </nav>
      <main className="main">{children}</main>
    </div>
  );
}
