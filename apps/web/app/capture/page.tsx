"use client";

import { useEffect, useRef, useState } from "react";
import Shell from "@/components/Shell";
import Icon from "@/components/Icon";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";
import { useToast } from "@/lib/toast";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001";
const DEVICE_ID_KEY = "nexora.deviceId";

// "desktop-app" when running inside the Electron wrapper (see apps/desktop),
// "web-browser" otherwise — same code path, just a different device label.
function detectDeviceModel(): "desktop-app" | "web-browser" {
  if (typeof navigator !== "undefined" && /Electron/i.test(navigator.userAgent)) return "desktop-app";
  return "web-browser";
}

type SessionState = "idle" | "active" | "recording" | "uploading";

export default function CapturePage() {
  const { getIdToken } = useAuth();
  const toast = useToast();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [state, setState] = useState<SessionState>("idle");
  const [lastCapture, setLastCapture] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  async function ensureDeviceId(): Promise<string> {
    const cached = typeof localStorage !== "undefined" ? localStorage.getItem(DEVICE_ID_KEY) : null;
    if (cached) return cached;
    const token = await getIdToken();
    const res = await apiFetch<{ data: { id: string } }>("/v1/devices", token, {
      method: "POST",
      body: JSON.stringify({ model: detectDeviceModel() }),
    });
    localStorage.setItem(DEVICE_ID_KEY, res.data.id);
    return res.data.id;
  }

  async function startSession() {
    setError(null);
    try {
      const deviceId = await ensureDeviceId();
      const token = await getIdToken();
      const res = await apiFetch<{ data: { id: string } }>("/v1/sessions", token, {
        method: "POST",
        body: JSON.stringify({ mode: "full", deviceId }),
      });
      setSessionId(res.data.id);
      setState("active");
      toast("Session started", "success");
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) {
        setError("No active capture consent on file. Grant one in the Privacy tab first.");
      } else {
        setError(e instanceof ApiError ? e.detail : "Failed to start session");
      }
    }
  }

  async function startRecording() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => chunksRef.current.push(e.data);
      mr.start();
      mediaRecorderRef.current = mr;
      setState("recording");
    } catch {
      setError("Microphone access denied or unavailable.");
    }
  }

  async function stopAndUpload() {
    const mr = mediaRecorderRef.current;
    if (!mr || !sessionId) return;
    setState("uploading");
    const stopped = new Promise<Blob>((resolve) => {
      mr.onstop = () => {
        resolve(new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" }));
        mr.stream.getTracks().forEach((t) => t.stop());
      };
    });
    mr.stop();
    try {
      const blob = await stopped;
      const token = await getIdToken();
      const res = await fetch(`${API_URL}/v1/sessions/${sessionId}/segments`, {
        method: "POST",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          "Content-Type": blob.type || "audio/webm",
        },
        body: blob,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(body.detail || "Upload failed");
      }
      const data = await res.json();
      setLastCapture(data.data.text ? `"${data.data.text}"` : "No speech detected in that chunk.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      mediaRecorderRef.current = null;
      setState("active");
    }
  }

  async function endSession() {
    if (!sessionId) return;
    try {
      const token = await getIdToken();
      await apiFetch(`/v1/sessions/${sessionId}/end`, token, { method: "POST" });
      setState("idle");
      setSessionId(null);
      setLastCapture(null);
      setSummary(null);
      toast("Session ended", "info");
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Failed to end session");
    }
  }

  async function summarize() {
    if (!sessionId) return;
    setError(null);
    setSummary(null);
    setSummarizing(true);
    try {
      const token = await getIdToken();
      const res = await apiFetch<{ data: { summary: string | null } }>(`/v1/sessions/${sessionId}/summarize`, token, {
        method: "POST",
      });
      setSummary(res.data.summary || "Nothing substantive to summarize yet.");
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Summarize failed");
    } finally {
      setSummarizing(false);
    }
  }

  return (
    <Shell>
      <div className="page-head">
        <h2>Capture</h2>
        <div className="sub">Record a conversation chunk — it's transcribed and extracted automatically.</div>
      </div>
      {error && <div className="error-box">{error}</div>}

      <div className="card" style={{ textAlign: "center", padding: "36px 20px" }}>
        <button
          onClick={state === "idle" ? startSession : state === "active" ? startRecording : state === "recording" ? stopAndUpload : undefined}
          disabled={state === "uploading"}
          style={{
            width: 96,
            height: 96,
            borderRadius: "50%",
            border: "none",
            cursor: state === "uploading" ? "default" : "pointer",
            background: state === "recording" ? "var(--danger)" : "var(--accent)",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto",
            boxShadow: state === "recording" ? "0 0 0 8px var(--danger-soft)" : "0 0 0 8px var(--accent-soft)",
            transition: "box-shadow 0.3s ease, background 0.15s ease",
          }}
        >
          <Icon name={state === "recording" ? "stop" : "mic"} size={34} />
        </button>

        <div className="mt-md" style={{ fontSize: 14, fontWeight: 600 }}>
          {state === "idle" && "Start a session to begin"}
          {state === "active" && "Tap to record a chunk"}
          {state === "recording" && "Recording… tap to stop"}
          {state === "uploading" && "Transcribing…"}
        </div>

        {sessionId && (
          <div className="flex gap-sm mt-md" style={{ justifyContent: "center" }}>
            <button className="btn btn-secondary btn-sm" onClick={summarize} disabled={summarizing || state === "recording"}>
              <Icon name="file-text" size={14} />
              {summarizing ? "Summarizing…" : "Summarize session"}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={endSession} disabled={state === "recording"}>
              End session
            </button>
          </div>
        )}
      </div>

      {lastCapture && (
        <div className="card">
          <div className="card-row">
            <span className="muted" style={{ fontWeight: 600 }}>
              Last capture
            </span>
            <Icon name="quote" size={15} className="dim" />
          </div>
          <p className="mt-sm" style={{ fontSize: 14 }}>
            {lastCapture}
          </p>
        </div>
      )}

      {summary && (
        <div className="card">
          <div className="card-row">
            <span className="muted" style={{ fontWeight: 600 }}>
              Session summary
            </span>
            <Icon name="file-text" size={15} className="dim" />
          </div>
          <p className="mt-sm" style={{ fontSize: 14 }}>
            {summary}
          </p>
        </div>
      )}
    </Shell>
  );
}
