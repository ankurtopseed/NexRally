import { Image } from "expo-image";
import { Medal } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, Pressable, View } from "react-native";
import { AppHeader } from "@/components/AppHeader";
import { Eyebrow, PageHeading, Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { StateMessage } from "@/components/StateMessage";
import { useDefaultRankingScope, useRankingCategories, useRankingOrganisations, useRankings } from "@/lib/queries";
import { ThemeColors, useThemedStyles } from "@/lib/theme";

export default function RankingsScreen() {
  const styles = useThemedStyles(createStyles);
  const scopeQuery = useDefaultRankingScope();
  const organisationsQuery = useRankingOrganisations();
  const categoriesQuery = useRankingCategories();
  const [year, setYear] = useState<number | undefined>();
  const [organisationId, setOrganisationId] = useState<number | null | undefined>();
  const [categoryId, setCategoryId] = useState<number | null | undefined>();
  const effectiveYear = year ?? scopeQuery.data?.year ?? new Date().getFullYear();
  const effectiveOrganisation = organisationId === undefined ? scopeQuery.data?.organisation_id : organisationId;
  const effectiveCategory = categoryId === undefined ? scopeQuery.data?.category_id : categoryId;
  const query = useRankings({
    year: effectiveYear,
    organisation_id: effectiveOrganisation,
    category_id: effectiveCategory,
  });
  const years = scopeQuery.data?.available_years.length ? scopeQuery.data.available_years : [effectiveYear];
  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader />
      <PageHeading title="Rankings" subtitle="Every point tells a story. See where the league stands." />
      <Panel style={styles.filters}>
        <Text style={styles.filterLabel}>RANKING YEAR</Text>
        <ScrollView horizontal style={{flexGrow:0,flexShrink:0}} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {years.map((option) => (
            <FilterChip key={option} label={String(option)} selected={effectiveYear === option} onPress={() => setYear(option)} />
          ))}
        </ScrollView>
        <Text style={styles.filterLabel}>ORGANISATION</Text>
        {organisationsQuery.isError ? <Text style={styles.filterError}>{organisationsQuery.error.message}</Text> : null}
        <ScrollView horizontal style={{flexGrow:0,flexShrink:0}} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <FilterChip label="All" selected={effectiveOrganisation == null} onPress={() => setOrganisationId(null)} />
          {(organisationsQuery.data ?? []).map((organisation) => (
            <FilterChip key={organisation.id} label={organisation.name} selected={effectiveOrganisation === organisation.id} onPress={() => setOrganisationId(organisation.id)} />
          ))}
        </ScrollView>
        <Text style={styles.filterLabel}>CATEGORY</Text>
        {categoriesQuery.isError ? <Text style={styles.filterError}>{categoriesQuery.error.message}</Text> : null}
        <ScrollView horizontal style={{flexGrow:0,flexShrink:0}} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <FilterChip label="All" selected={effectiveCategory == null} onPress={() => setCategoryId(null)} />
          {(categoriesQuery.data ?? []).map((category) => (
            <FilterChip key={category.id} label={category.name} selected={effectiveCategory === category.id} onPress={() => setCategoryId(category.id)} />
          ))}
        </ScrollView>
      </Panel>
      <View style={styles.header}>
        <Eyebrow>LEAGUE LEADERS</Eyebrow>
        {query.data ? <Text style={styles.count}>{query.data.length} PLAYERS</Text> : null}
      </View>
      {query.isLoading ? <Panel><Text style={styles.muted}>Loading player rankings…</Text></Panel> :
        query.isError ? <Panel><StateMessage title="Rankings unavailable" detail={query.error.message} onRetry={() => void query.refetch()} /></Panel> :
          query.data?.length ? (
            <Panel style={styles.list}>
              <View style={styles.columnHead}><Text style={styles.columnLabel}>RANK / PLAYER</Text><Text style={styles.columnLabel}>POINTS</Text></View>
              {query.data.map((entry, index) => (
                <View key={`${entry.player_id ?? entry.rank}-${index}`} style={[styles.row, index > 0 && styles.rowBorder]}>
                  <Text style={[styles.rank, entry.rank <= 3 && styles.topRank]}>{String(entry.rank).padStart(2, "0")}</Text>
                  {entry.profile_photo_url ? (
                    <Image source={{ uri: entry.profile_photo_url }} style={styles.avatar} contentFit="cover" />
                  ) : (
                    <View style={styles.avatarFallback}><Text style={styles.avatarText}>{entry.player_name.trim().charAt(0).toUpperCase()}</Text></View>
                  )}
                  <Text numberOfLines={1} style={styles.player}>{entry.player_name}</Text>
                  {entry.rank <= 3 ? <Medal size={15} color={entry.rank === 1 ? "#D5B768" : "#95A9B6"} /> : null}
                  <Text style={styles.points}>{entry.points.toLocaleString()}</Text>
                </View>
              ))}
            </Panel>
          ) : <Panel><StateMessage title="No rankings published" detail="Player standings will show here after results are available." /></Panel>}
      <Text style={styles.footnote}>Rankings reflect data supplied by the TTCL league service.</Text>
    </Screen>
  );
}

function FilterChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: selected }} style={[styles.chip, selected && styles.chipSelected]}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 35 },
  filters: { padding: 13, marginBottom: 18, gap: 8 },
  filterLabel: { color: colors.textMuted, fontSize: 12, letterSpacing: 1.2, fontWeight: "900", marginTop: 3 },
  filterError: { color: colors.danger, fontSize: 10 },
  chips: { gap: 7, paddingVertical: 2 },
  chip: { minHeight: 34, justifyContent: "center", paddingHorizontal: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 10 },
  chipSelected: { borderColor: colors.accent, backgroundColor: colors.accentFaint },
  chipText: { color: colors.textMuted, fontSize: 12, fontWeight: "800" },
  chipTextSelected: { color: colors.accent },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  count: { color: colors.textMuted, fontSize: 12, letterSpacing: 1.2, fontWeight: "700" },
  list: { paddingHorizontal: 13, paddingVertical: 6 },
  columnHead: { height: 38, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  columnLabel: { color: colors.textMuted, fontSize: 12, letterSpacing: 1.2, fontWeight: "800" },
  row: { minHeight: 59, flexDirection: "row", alignItems: "center", gap: 9 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  rank: { width: 24, color: colors.textMuted, fontSize: 12, fontWeight: "900" },
  topRank: { color: colors.accent },
  avatar: { width: 31, height: 31, borderRadius: 16, backgroundColor: colors.backgroundAlt },
  avatarFallback: { width: 31, height: 31, borderRadius: 16, backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.accent, fontWeight: "800", fontSize: 12 },
  player: { flex: 1, color: colors.text, fontSize: 12, fontWeight: "700" },
  points: { color: colors.text, fontSize: 12, fontWeight: "900", minWidth: 42, textAlign: "right" },
  muted: { color: colors.textMuted, fontSize: 12 },
  footnote: { color: colors.textMuted, fontSize: 12, lineHeight: 16, marginTop: 14, textAlign: "center" },
});
