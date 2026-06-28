import { useEffect, useState } from "react";
import { View, Text, FlatList, StyleSheet, ActivityIndicator } from "react-native";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";
import { colors } from "@/lib/theme";

interface Commitment {
  id: string;
  text: string;
  promisor: string;
  promisee: string | null;
  dueAt: string | null;
}

export default function CommitmentsScreen() {
  const { getIdToken } = useAuth();
  const [commitments, setCommitments] = useState<Commitment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const token = await getIdToken();
        const res = await apiFetch<{ data: Commitment[] }>("/v1/commitments?status=open", token);
        setCommitments(res.data);
      } catch (e) {
        setError(e instanceof ApiError ? e.detail : "Failed to load commitments");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />;

  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>What did I promise?</Text>
      {error && <Text style={styles.errorText}>{error}</Text>}
      <FlatList
        data={commitments}
        keyExtractor={(c) => c.id}
        ListEmptyComponent={<Text style={styles.muted}>No open commitments.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.cardText}>{item.text}</Text>
            <Text style={styles.muted}>
              {item.promisor} → {item.promisee || "unspecified"}
              {item.dueAt ? ` · due ${item.dueAt}` : ""}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: 16 },
  heading: { color: colors.text, fontSize: 20, fontWeight: "700", marginBottom: 16 },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 10, padding: 14, marginBottom: 10 },
  cardText: { color: colors.text, marginBottom: 4 },
  muted: { color: colors.textDim, fontSize: 13 },
  errorText: { color: colors.danger, marginBottom: 10 },
});
