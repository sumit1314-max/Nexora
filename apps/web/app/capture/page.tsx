"use client";

import { useEffect, useRef, useState } from "react";
import Shell from "@/components/Shell";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001";
const DEVICE_ID_KEY = "nexora.deviceId";

// "desktop-app" when running inside the Electron wrapper (see apps/desktop),
// "web-browser" otherwise — same code path, just a different device label.
function detectDeviceModel(): "desktop-app" | "web-browser" {
  if (typeof navigator !== "undefined" && /Electron/i.test(navigator.userAgent)) return "desktop-app";
  return "web-browser";
}

type SessionState = "idle" | "active" | "recording";

export default function CapturePage() {
  const { getIdToken } = useAuth();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [state, setState] = useState<SessionState>("idle");
  const [status, setStatus] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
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
    } catch (e) {
      setError("Microphone access denied or unavailable.");
    }
  }

  async function stopAndUpload() {
    const mr = mediaRecorderRef.current;
    if (!mr || !sessionId) return;
    setStatus("Uploading…");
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
      setStatus(data.data.text ? `Captured: "${data.data.text}"` : "Captured (no speech detected)");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
      setStatus(null);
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
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Failed to end session");
    }
  }

  async function summarize() {
    if (!sessionId) return;
    setError(null);
    setSummary(null);
    try {
      const token = await getIdToken();
      const res = await apiFetch<{ data: { summary: string | null } }>(`/v1/sessions/${sessionId}/summarize`, token, {
        method: "POST",
      });
      setSummary(res.data.summary || "Nothing substantive to summarize yet.");
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Summarize failed");
    }
  }

  return (
    <Shell>
      <h2>Capture</h2>
      {error && <div className="error-box">{error}</div>}

      <div className="card">
        {state === "idle" && (
          <button className="btn" onClick={startSession}>
            Start session
          </button>
        )}
        {state === "active" && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="btn" onClick={startRecording}>
              ● Record a chunk
            </button>
            <button className="btn btn-secondary" onClick={summarize}>
              Summarize session so far
            </button>
            <button className="btn btn-danger" onClick={endSession}>
              End session
            </button>
          </div>
        )}
        {state === "recording" && (
          <button className="btn btn-danger" onClick={stopAndUpload}>
            ■ Stop & upload
          </button>
        )}
        {status && <p className="muted" style={{ marginTop: 12 }}>{status}</p>}
        {summary && <p className="muted" style={{ marginTop: 12 }}>{summary}</p>}
      </div>
    </Shell>
  );
}
