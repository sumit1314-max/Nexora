"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import Icon from "@/components/Icon";

export default function LoginPage() {
  const { signIn, signUp } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "signin") await signIn(email, password);
      else await signUp(email, password);
      router.replace("/home");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign in");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="center-screen">
      <div className="card auth-card">
        <div className="auth-logo">
          <Icon name="brain" size={22} />
        </div>
        <h2>NEXORA</h2>
        <p className="muted" style={{ marginTop: 4, marginBottom: 18 }}>
          Your second brain — memories, tasks, commitments.
        </p>
        {error && <div className="error-box">{error}</div>}
        <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <input
            className="input"
            type="email"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            className="input"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
          />
          <button className="btn" type="submit" disabled={busy} style={{ padding: "11px 16px" }}>
            {busy ? "Working…" : mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>
        <p className="muted" style={{ marginTop: 16 }}>
          {mode === "signin" ? "No account yet?" : "Already have an account?"}{" "}
          <a onClick={() => setMode(mode === "signin" ? "signup" : "signin")} style={{ cursor: "pointer" }}>
            {mode === "signin" ? "Create one" : "Sign in"}
          </a>
        </p>
      </div>
    </div>
  );
}
