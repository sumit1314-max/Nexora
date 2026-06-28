import { useEffect, useState } from "react";
import { View, Text, TextInput, Pressable, FlatList, StyleSheet, ActivityIndicator } from "react-native";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";
import { colors } from "@/lib/theme";

interface AssistantAnswer {
  answer: string | null;
  citations: unknown[];
  confidence: number;
  reason: string | null;
}
interface Memory {
  id: string;
  type: string;
  title: string;
  createdAt: string;
}

export default function DashboardScreen() {
  const { getIdToken } = useAuth();
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<AssistantAnswer | null>(null);
  const [asking, setAsking] = useState(false);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const token = await getIdToken();
        const res = await apiFetch<{ data: Memory[] }>("/v1/memories?limit=20", token);
        setMemories(res.data);
      } catch (e) {
        setError(e instanceof ApiError ? e.detail : "Failed to load memories");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function onAsk() {
    if (!query.trim()) return;
    setAsking(true);
    setError(null);
    setAnswer(null);
    try {
      const token = await getIdToken();
      const res = await apiFetch<{ data: AssistantAnswer }>("/v1/assistant/query", token, {
        method: "POST",
        body: JSON.stringify({ query }),
      });
      setAnswer(res.data);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Query failed");
    } finally {
      setAsking(false);
    }
  }

  return (
    <View style={styles.screen}>
      <View style={styles.askRow}>
        <TextInput
          style={styles.input}
          placeholder="What did I promise?"
          placeholderTextColor={colors.textDim}
          value={query}
          onChangeText={setQuery}
        />
        <Pressable style={styles.askButton} onPress={onAsk} disabled={asking}>
          {asking ? <ActivityIndicator color="white" /> : <Text style={styles.askButtonText}>Ask</Text>}
        </Pressable>
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      {answer && (
        <View style={styles.card}>
          {answer.answer ? (
            <Text style={styles.cardText}>{answer.answer}</Text>
          ) : (
            <Text style={styles.muted}>
              No matching memory found{answer.reason ? ` (${answer.reason})` : ""}. NEXORA never
              guesses.
            </Text>
          )}
        </View>
      )}

      <Text style={styles.heading}>Recent memories</Text>
      {loading ? (
        <ActivityIndicator color={colors.accent} />
      ) : (
        <FlatList
          data={memories}
          keyExtractor={(m) => m.id}
          ListEmptyComponent={<Text style={styles.muted}>No memories yet.</Text>}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.cardText}>{item.title}</Text>
              <Text style={styles.muted}>{item.type}</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: 16 },
  askRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  input: {
    flex: 1,
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    color: colors.text,
  },
  askButton: { backgroundColor: colors.accent, borderRadius: 8, paddingHorizontal: 16, justifyContent: "center" },
  askButtonText: { color: "white", fontWeight: "700" },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 10, padding: 14, marginBottom: 10 },
  cardText: { color: colors.text },
  muted: { color: colors.textDim, fontSize: 13 },
  heading: { color: colors.text, fontSize: 18, fontWeight: "700", marginTop: 8, marginBottom: 8 },
  errorText: { color: colors.danger, marginBottom: 10 },
});
