"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { apiFetch, pingBackend } from "@/lib/api";
import Icon, { type IconName } from "@/components/Icon";

const LINKS: { href: string; label: string; icon: IconName }[] = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/capture", label: "Capture", icon: "mic" },
  { href: "/ask", label: "Ask", icon: "sparkles" },
  { href: "/timeline", label: "Timeline", icon: "timeline" },
  { href: "/tasks", label: "Tasks", icon: "check-square" },
  { href: "/commitments", label: "Commitments", icon: "handshake" },
  { href: "/notifications", label: "Notifications", icon: "bell" },
  { href: "/privacy", label: "Privacy", icon: "shield" },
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
  const color = online == null ? "var(--text-muted)" : online ? "var(--success)" : "var(--danger)";
  const label = online == null ? "Checking…" : online ? "Backend online" : "Backend offline";
  return (
    <div className="muted" style={{ display: "flex", alignItems: "center", gap: 7, padding: "6px 11px" }}>
      <span style={{ width: 8, height: 8, borderRadius: 999, background: color, display: "inline-block" }} />
      {label}
    </div>
  );
}

export default function Shell({ children }: { children: ReactNode }) {
  const { user, role, loading, signOut, getIdToken } = useAuth();
  const { theme, toggle } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const profileEnsured = useRef<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (!user || profileEnsured.current === user.uid) return;
    profileEnsured.current = user.uid;
    getIdToken().then((token) => apiFetch("/v1/me", token).catch(() => {}));
  }, [user, getIdToken]);

  if (loading || !user) {
    return <div className="center-screen muted">Loading…</div>;
  }

  const links = role === "admin" ? [...LINKS, { href: "/admin", label: "Admin", icon: "users" as IconName }] : LINKS;

  return (
    <div className="layout">
      <nav className="nav">
        <div className="nav-brand">
          <span className="logo">
            <Icon name="brain" size={16} />
          </span>
          <span>NEXORA</span>
        </div>
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={`nav-link ${pathname === l.href ? "active" : ""}`}>
            <Icon name={l.icon} size={18} />
            <span>{l.label}</span>
          </Link>
        ))}
        <div style={{ flex: 1 }} />
        <BackendStatus />
        <button className="nav-link" onClick={toggle} style={{ background: "none", border: "none", cursor: "pointer", textAlign: "left" }}>
          <Icon name={theme === "dark" ? "sun" : "moon"} size={18} />
          <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
        </button>
        <div className="muted" style={{ padding: "8px 11px", wordBreak: "break-all", fontSize: 12 }}>
          {user.email}
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => signOut()} style={{ width: "100%" }}>
          <Icon name="logout" size={16} />
          Sign out
        </button>
      </nav>
      <main className="main">{children}</main>
    </div>
  );
}
