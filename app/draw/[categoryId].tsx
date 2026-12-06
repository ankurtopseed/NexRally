import { useLocalSearchParams, router } from "expo-router";
import { ArrowLeft, Trophy } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppHeader } from "@/components/AppHeader";
import { Eyebrow, PageHeading, Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { StateMessage } from "@/components/StateMessage";
import { usePublishedDraw } from "@/lib/queries";
import { ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";

export default function PublishedDrawScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { categoryId } = useLocalSearchParams<{ categoryId: string }>();
  const query = usePublishedDraw(categoryId, Boolean(categoryId));
  const draw = query.data;
  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader />
      <Pressable style={styles.back} onPress={() => router.back()} accessibilityRole="button">
        <ArrowLeft size={16} color={colors.accent} />
        <Text style={styles.backText}>BACK</Text>
      </Pressable>
      {query.isLoading ? <Panel><Text style={styles.muted}>Loading published draw…</Text></Panel> :
        query.isError ? <Panel><StateMessage title="Draw unavailable" detail={query.error.message} onRetry={() => void query.refetch()} /></Panel> :
          draw ? (
            <>
              <PageHeading title={draw.name} subtitle={`Published bracket · Version ${draw.version}`} />
              {draw.winner ? (
                <Panel style={styles.winner}>
                  <Trophy size={18} color={colors.accent} />
                  <View><Eyebrow>WINNER</Eyebrow><Text style={styles.winnerName}>{draw.winner}</Text></View>
                </Panel>
              ) : null}
              <Panel style={styles.section}>
                <Eyebrow>DRAW STATUS</Eyebrow>
                <Text style={styles.status}>{draw.status.replaceAll("_", " ").toUpperCase()}</Text>
              </Panel>
              <Panel style={styles.section}>
                <Eyebrow>PLAYERS & SEEDS</Eyebrow>
                {draw.slots.length ? draw.slots.map((slot) => (
                  <View key={slot.number} style={styles.slot}>
                    <Text style={styles.number}>{String(slot.number).padStart(2, "0")}</Text>
                    <Text style={styles.player} numberOfLines={2}>{slot.name || "BYE"}</Text>
                    {slot.seed != null ? <Text style={styles.seed}>SEED {slot.seed}</Text> : null}
                  </View>
                )) : <Text style={styles.muted}>The published draw has no player slots.</Text>}
              </Panel>
              <Panel style={styles.section}>
                <Eyebrow>MATCHES</Eyebrow>
                {draw.matches.length ? draw.matches.map((match) => (
                  <View key={match.number} style={styles.match}>
                    <View style={styles.matchHeader}>
                      <Text style={styles.round}>{match.round} · MATCH {match.number}</Text>
                      <Text style={styles.matchStatus}>{match.status.replaceAll("_", " ").toUpperCase()}</Text>
                    </View>
                    <View style={styles.participants}>
                      <Text style={styles.player} numberOfLines={2}>{match.participants[0] || "TBD"}</Text>
                      <Text style={styles.score}>{match.scores[0] ?? "–"} : {match.scores[1] ?? "–"}</Text>
                      <Text style={styles.player} numberOfLines={2}>{match.participants[1] || "TBD"}</Text>
                    </View>
                    {match.table_number ? <Text style={styles.table}>TABLE {match.table_number}</Text> : null}
                  </View>
                )) : <Text style={styles.muted}>No matches are published yet.</Text>}
              </Panel>
            </>
          ) : null}
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 35 },
  back: { flexDirection: "row", alignItems: "center", gap: 7, minHeight: 34, marginBottom: 13 },
  backText: { color: colors.accent, fontSize: 12, fontWeight: "900", letterSpacing: 1.2 },
  section: { marginBottom: 12, gap: 9 },
  winner: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 },
  winnerName: { color: colors.text, fontSize: 15, fontWeight: "800", marginTop: 5 },
  status: { color: colors.text, fontSize: 12, fontWeight: "800" },
  slot: { minHeight: 45, flexDirection: "row", alignItems: "center", gap: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  number: { color: colors.accent, fontSize: 12, fontWeight: "900", width: 23 },
  player: { color: colors.text, fontSize: 12, flex: 1 },
  seed: { color: colors.textMuted, fontSize: 12, fontWeight: "800" },
  match: { paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 8 },
  matchHeader: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  round: { color: colors.textMuted, fontSize: 12, fontWeight: "800", letterSpacing: 0.6 },
  matchStatus: { color: colors.accent, fontSize: 12, fontWeight: "800" },
  participants: { flexDirection: "row", alignItems: "center", gap: 8 },
  score: { color: colors.text, fontSize: 13, fontWeight: "900" },
  table: { color: colors.textMuted, fontSize: 8 },
  muted: { color: colors.textMuted, fontSize: 11 },
});
