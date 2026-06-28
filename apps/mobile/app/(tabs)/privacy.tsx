import { useEffect, useState } from "react";
import { router } from "expo-router";
import { View, Text, Pressable, ScrollView, StyleSheet, ActivityIndicator } from "react-native";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";
import { colors } from "@/lib/theme";

interface Consent {
  id: string;
  scope: string;
  state: "granted" | "revoked";
  grantedAt: string;
}

export default function PrivacyScreen() {
  const { getIdToken, signOut } = useAuth();
  const [consents, setConsents] = useState<Consent[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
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
    load();
  }, []);

  const hasActiveSessionConsent = consents.some((c) => c.scope === "session" && c.state === "granted");

  async function grantConsent() {
    setBusy(true);
    setError(null);
    try {
      const token = await getIdToken();
      await apiFetch("/v1/consents", token, {
        method: "POST",
        body: JSON.stringify({ scope: "session", jurisdiction: "unspecified" }),
      });
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Failed to grant consent");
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

  if (loading) return <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: 16 }}>
      <Text style={styles.heading}>Privacy</Text>
      {error && <Text style={styles.errorText}>{error}</Text>}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Capture consent</Text>
        <Text style={styles.muted}>NEXORA refuses to capture without an active consent (fail-closed).</Text>
        {hasActiveSessionConsent ? (
          <Text style={styles.success}>Active — capture is allowed</Text>
        ) : (
          <>
            <Text style={styles.errorText}>No active consent — capture is blocked</Text>
            <Pressable style={styles.button} onPress={grantConsent} disabled={busy}>
              <Text style={styles.buttonText}>Grant session consent</Text>
            </Pressable>
          </>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Delete everything</Text>
        <Text style={styles.muted}>
          Permanently deletes your memories, tasks, commitments, sessions, and recordings.
        </Text>
        <Pressable style={[styles.button, styles.danger]} onPress={eraseEverything} disabled={busy}>
          <Text style={styles.buttonText}>{busy ? "Deleting…" : "Delete everything"}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  heading: { color: colors.text, fontSize: 20, fontWeight: "700", marginBottom: 16 },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 10, padding: 14, marginBottom: 14 },
  cardTitle: { color: colors.text, fontWeight: "700", marginBottom: 6 },
  muted: { color: colors.textDim, fontSize: 13, marginBottom: 8 },
  success: { color: colors.success, fontWeight: "600" },
  button: { backgroundColor: colors.accent, borderRadius: 8, padding: 12, alignItems: "center", marginTop: 4 },
  danger: { backgroundColor: colors.danger },
  buttonText: { color: "white", fontWeight: "700" },
  errorText: { color: colors.danger, marginBottom: 8 },
});
