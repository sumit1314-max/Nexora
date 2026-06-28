import { useState } from "react";
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from "react-native";
import { Audio } from "expo-av";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";
import { colors } from "@/lib/theme";

const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://localhost:4001";

type SessionState = "idle" | "active" | "recording";

export default function CaptureScreen() {
  const { getIdToken } = useAuth();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [state, setState] = useState<SessionState>("idle");
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);

  async function startSession() {
    setError(null);
    try {
      const token = await getIdToken();
      const res = await apiFetch<{ data: { id: string } }>("/v1/sessions", token, {
        method: "POST",
        body: JSON.stringify({ mode: "full" }),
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
    const perm = await Audio.requestPermissionsAsync();
    if (!perm.granted) {
      setError("Microphone permission denied.");
      return;
    }
    await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
    const { recording: rec } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
    setRecording(rec);
    setState("recording");
  }

  async function stopAndUpload() {
    if (!recording || !sessionId) return;
    setStatus("Uploading…");
    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      if (!uri) throw new Error("No recording URI");

      const fileResp = await fetch(uri);
      const blob = await fileResp.blob();
      const token = await getIdToken();

      const res = await fetch(`${API_URL}/v1/sessions/${sessionId}/segments`, {
        method: "POST",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          "Content-Type": "audio/m4a",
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
      setRecording(null);
      setState("active");
    }
  }

  async function endSession() {
    if (!sessionId) return;
    try {
      const token = await getIdToken();
      await apiFetch(`/v1/sessions/${sessionId}/end`, token, { method: "POST" });
      setState("idle");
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
    <View style={styles.screen}>
      <Text style={styles.heading}>Capture</Text>
      {error && <Text style={styles.errorText}>{error}</Text>}

      {state === "idle" && (
        <Pressable style={styles.button} onPress={startSession}>
          <Text style={styles.buttonText}>Start session</Text>
        </Pressable>
      )}

      {state === "active" && (
        <>
          <Pressable style={styles.button} onPress={startRecording}>
            <Text style={styles.buttonText}>● Record a chunk</Text>
          </Pressable>
          <Pressable style={[styles.button, styles.secondary]} onPress={summarize}>
            <Text style={styles.buttonText}>Summarize session so far</Text>
          </Pressable>
          <Pressable style={[styles.button, styles.danger]} onPress={endSession}>
            <Text style={styles.buttonText}>End session</Text>
          </Pressable>
        </>
      )}

      {state === "recording" && (
        <Pressable style={[styles.button, styles.danger]} onPress={stopAndUpload}>
          <Text style={styles.buttonText}>■ Stop & upload</Text>
        </Pressable>
      )}

      {status && <Text style={styles.status}>{status}</Text>}
      {summary && <Text style={styles.status}>{summary}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: 16 },
  heading: { color: colors.text, fontSize: 20, fontWeight: "700", marginBottom: 16 },
  button: { backgroundColor: colors.accent, borderRadius: 8, padding: 14, alignItems: "center", marginBottom: 10 },
  secondary: { backgroundColor: colors.surface2, borderColor: colors.border, borderWidth: 1 },
  danger: { backgroundColor: colors.danger },
  buttonText: { color: "white", fontWeight: "700" },
  errorText: { color: colors.danger, marginBottom: 10 },
  status: { color: colors.textDim, marginTop: 8 },
});
