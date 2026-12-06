import { Image } from "expo-image";
import { CalendarDays, Clock3, MapPin } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import { AppHeader } from "@/components/AppHeader";
import { PageHeading, Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { StateMessage } from "@/components/StateMessage";
import { formatDateLabel } from "@/lib/format";
import { useAnnouncements } from "@/lib/queries";
import { ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";

export default function AnnouncementsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const query = useAnnouncements();
  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader />
      <PageHeading title="Announcements" subtitle="League news and upcoming TTCL events." />
      {query.isLoading ? <Panel><Text style={styles.muted}>Loading announcements…</Text></Panel> :
        query.isError ? <Panel><StateMessage title="Announcements unavailable" detail={query.error.message} onRetry={() => void query.refetch()} /></Panel> :
          query.data?.length ? query.data.map((announcement) => (
            <Panel key={announcement.id} style={styles.card}>
              {announcement.flyer_url ? (
                <Image source={{ uri: announcement.flyer_url }} contentFit="cover" style={styles.flyer} accessibilityLabel={`${announcement.title} flyer`} />
              ) : null}
              <Text style={styles.title}>{announcement.title}</Text>
              <View style={styles.meta}><CalendarDays size={14} color={colors.accent} /><Text style={styles.metaText}>{formatDateLabel(announcement.event_date)}</Text></View>
              <View style={styles.meta}><Clock3 size={14} color={colors.accent} /><Text style={styles.metaText}>{announcement.event_time}</Text></View>
              <View style={styles.meta}><MapPin size={14} color={colors.accent} /><Text style={styles.metaText}>{announcement.venue}</Text></View>
              {announcement.description ? <Text style={styles.description}>{announcement.description}</Text> : null}
            </Panel>
          )) : <Panel><StateMessage title="No announcements yet" detail="New league news and events will appear here." /></Panel>}
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 35 },
  card: { padding: 15, marginBottom: 12, gap: 10 },
  flyer: { width: "100%", height: 190, borderRadius: 13, backgroundColor: colors.backgroundAlt },
  title: { color: colors.text, fontSize: 17, fontWeight: "800" },
  meta: { flexDirection: "row", alignItems: "center", gap: 8 },
  metaText: { color: colors.textMuted, fontSize: 11 },
  description: { color: colors.text, fontSize: 12, lineHeight: 19, marginTop: 2 },
  muted: { color: colors.textMuted, fontSize: 12 },
});
