import { Href, router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarDays, MapPin, Trophy } from "lucide-react-native";
import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { AppHeader } from "@/components/AppHeader";
import { Eyebrow, PageHeading, Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { StateMessage } from "@/components/StateMessage";
import { fetchTournaments, useEventMatches } from "@/lib/queries";
import { ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";
import { goBackOrReplace } from "@/lib/navigation";
import { useAuth } from "@/lib/auth";
import { formatVenue } from "@/lib/format";

function dateLabel(date?: string | null) {
  if (!date) return "To be announced";
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? "To be announced" : parsed.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
}

export default function TournamentDetailsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status, player } = useAuth();
  const query = useQuery({
    queryKey: ["tournaments", id],
    queryFn: async () => (await fetchTournaments()).find((event) => String(event.id) === id),
    enabled: Boolean(id),
  });
  const item = query.data;
  const matchesQuery = useEventMatches(id, Boolean(item));
  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader />
      <Pressable style={styles.back} onPress={() => goBackOrReplace("/(tabs)/tournaments")} accessibilityRole="button">
        <ArrowLeft size={17} color={colors.accent} /><Text style={styles.backText}>ALL TOURNAMENTS</Text>
      </Pressable>
      {query.isLoading ? <Panel><Text style={styles.muted}>Loading tournament details…</Text></Panel> :
        query.isError ? <Panel><StateMessage title="Tournament details unavailable" detail={query.error.message} onRetry={() => void query.refetch()} /></Panel> :
          item ? (
            <>
              {item.image_url ? <Image source={{ uri: item.image_url }} contentFit="cover" style={styles.heroImage} /> : null}
              <PageHeading title={item.title} subtitle={item.description || "Tournament information from the TTCL league service."} />
              <Panel style={styles.details}>
                <Info icon={<CalendarDays size={16} color={colors.accent} />} label="EVENT DATES" value={`${dateLabel(item.start_date)}${item.end_date ? ` – ${dateLabel(item.end_date)}` : ""}`} />
                <Info icon={<MapPin size={16} color={colors.accent} />} label="VENUE" value={formatVenue(item.venue,item.location)} />
                <Info icon={<CalendarDays size={16} color={colors.accent} />} label="EVENT STATUS" value={item.registration_status?.replaceAll("_", " ").toUpperCase() || "UNAVAILABLE"} last />
              </Panel>
              {item.categories?.length ? (
                <Panel style={styles.section}>
                  <Eyebrow>EVENT CATEGORIES</Eyebrow>
                  {item.categories.map((category) => (
                    <View key={category.id} style={styles.categoryRow}>
                      <Text style={styles.categoryName}>{category.name}</Text>
                      <Text style={styles.body}>{category.players_required > 1 ? `${category.players_required} players · ` : ""}{category.entry_fee ? `₹${category.entry_fee}` : "Free"} · Day {category.day}</Text>
                    </View>
                  ))}
                  {Object.entries(item.day_min_fees ?? {}).map(([day, fee]) => (
                    <Text key={day} style={styles.minimumNote}>Day {day} first-category minimum: ₹{fee}</Text>
                  ))}
                </Panel>
              ) : null}
              {item.categories?.some((category) => item.published_draws?.includes(category.id)) ? (
                <Panel style={styles.section}>
                  <Eyebrow>PUBLISHED DRAWS</Eyebrow>
                  {item.categories.filter((category) => item.published_draws?.includes(category.id)).map((category) => (
                    <Pressable key={category.id} style={styles.drawLink} onPress={() => router.push(`/draw/${category.id}` as Href)} accessibilityRole="button">
                      <Trophy size={15} color={colors.accent} />
                      <Text style={styles.categoryName}>{category.name}</Text>
                      <Text style={styles.openDraw}>VIEW DRAW</Text>
                    </Pressable>
                  ))}
                </Panel>
              ) : null}
              {matchesQuery.isLoading ? <Panel style={styles.section}><Text style={styles.body}>Loading match schedule…</Text></Panel> :
                matchesQuery.isError ? <Panel style={styles.section}><StateMessage title="Match schedule unavailable" detail={matchesQuery.error.message} onRetry={() => void matchesQuery.refetch()} /></Panel> :
                  matchesQuery.data?.length ? (
                    <Panel style={styles.section}>
                      <Eyebrow>MATCH SCHEDULE & RESULTS</Eyebrow>
                      {matchesQuery.data.map((match) => (
                        <View key={match.id} style={styles.matchRow}>
                          <View style={styles.matchHeader}>
                            <Text style={styles.matchCategory}>{match.category_name} · {match.round_name}</Text>
                            <Text style={styles.matchStatus}>{match.status.replaceAll("_", " ").toUpperCase()}</Text>
                          </View>
                          <Text style={styles.matchPlayer}>{match.participant_one || "TBD"}  {match.score_one ?? "–"} : {match.score_two ?? "–"}  {match.participant_two || "TBD"}</Text>
                          {match.scheduled_at ? <Text style={styles.matchTime}>{dateLabel(match.scheduled_at)}</Text> : null}
                        </View>
                      ))}
                    </Panel>
                  ) : null}
              {item.registration_status === "upcoming" ? (
                <ActionButton
                  title="REGISTER FOR THIS EVENT"
                  onPress={() => {
                    const destinationPath = `/tournament/${item.id}/register`;
                    const destination = destinationPath as Href;
                    if (status === "signedIn") router.push(destination);
                    else router.push(`/sign-in?next=${encodeURIComponent(destinationPath)}`);
                  }}
                  style={styles.registerButton}
                />
              ) : null}
            </>
          ) : <Panel><StateMessage title="Tournament not found" detail="It may have been unpublished or moved." /></Panel>}
    </Screen>
  );
}

function Info({ icon, label, value, last = false }: { icon: React.ReactNode; label: string; value: string; last?: boolean }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.infoRow, !last && styles.infoBorder]}>
      {icon}<View style={styles.infoCopy}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 35 },
  back: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 17, minHeight: 35 },
  backText: { color: colors.accent, fontSize: 12, fontWeight: "900", letterSpacing: 1.3 },
  heroImage: { width: "100%", height: 190, borderRadius: 20, marginBottom: 22, backgroundColor: colors.surface },
  details: { paddingVertical: 5, paddingHorizontal: 15 },
  infoRow: { minHeight: 65, flexDirection: "row", alignItems: "center", gap: 12 },
  infoBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  infoCopy: { flex: 1, gap: 4 },
  infoLabel: { color: colors.textMuted, fontSize: 12, letterSpacing: 1.1, fontWeight: "800" },
  infoValue: { color: colors.text, fontSize: 12, lineHeight: 17, fontWeight: "600" },
  section: { marginTop: 12, gap: 9 },
  body: { color: colors.textMuted, fontSize: 12, lineHeight: 19 },
  categoryRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 4 },
  categoryName: { color: colors.text, fontSize: 13, fontWeight: "700" },
  minimumNote: { color: colors.warning, fontSize: 11 },
  drawLink: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  openDraw: { color: colors.accent, fontSize: 12, fontWeight: "900", letterSpacing: 0.8, marginLeft: "auto" },
  matchRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 6 },
  matchHeader: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  matchCategory: { color: colors.text, fontSize: 12, fontWeight: "800", flex: 1 },
  matchStatus: { color: colors.accent, fontSize: 12, fontWeight: "800" },
  matchPlayer: { color: colors.text, fontSize: 12, lineHeight: 18 },
  matchTime: { color: colors.textMuted, fontSize: 9 },
  registerButton: { marginTop: 16 },
  muted: { color: colors.textMuted, fontSize: 12 },
});
