import { Redirect, router } from "expo-router";
import { Image } from "expo-image";
import { ArrowRight, CalendarDays, MapPin, Trophy, Users, Building2 } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { FadeInDown, useReducedMotion } from "react-native-reanimated";
import { AppHeader } from "@/components/AppHeader";
import { Eyebrow, Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { StateMessage } from "@/components/StateMessage";
import { useLeagueStats, usePlayer, useRankings, useTournaments } from "@/lib/queries";
import { useAuth } from "@/lib/auth";
import { radius, ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";
import { formatDateLabel } from "@/lib/format";
import { Tournament } from "@/lib/types";

export default function HomeScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { width } = useWindowDimensions();
  const wide = width >= 768;
  const { status } = useAuth();
  const playerQuery = usePlayer(status === "signedIn");
  const leagueStats = useLeagueStats();
  const tournamentsQuery = useTournaments();
  const rankingsQuery = useRankings();
  // Web equivalent: signed-in visitors on "/" are sent to their profile.
  if (status === "signedIn") return <Redirect href="/(tabs)/profile" />;
  const player = playerQuery.data;
  const displayName = player?.first_name ?? player?.name?.split(" ")[0];
  const firstTournament = tournamentsQuery.data
    ?.filter((item) => item.registration_status === "upcoming" && item.start_date && new Date(item.start_date).getTime() > Date.now())
    .sort((a, b) => new Date(a.start_date!).getTime() - new Date(b.start_date!).getTime())[0];
  const topRanked = rankingsQuery.data?.slice(0, 3) ?? [];

  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader name={displayName} />
      <HeroCard onPress={() => router.push("/(tabs)/tournaments")} wide={wide} />

      <View style={styles.sectionHeader}>
        <View><Eyebrow>THE LEAGUE, SO FAR</Eyebrow><Text style={styles.sectionTitle}>At a glance</Text></View>
      </View>
      {leagueStats.isError ? <Panel><StateMessage title="League stats unavailable" detail={leagueStats.error.message} onRetry={() => void leagueStats.refetch()} /></Panel> :
        <View style={styles.statsGrid}>
          <Stat label="Events conducted" value={leagueStats.data?.events_conducted} Icon={CalendarDays} wide={wide} />
          <Stat label="Registered players" value={leagueStats.data?.registered_players} Icon={Users} wide={wide} />
          <Stat label="Organisations" value={leagueStats.data?.organisations} Icon={Building2} wide={wide} />
          <Stat label="Tournaments completed" value={leagueStats.data?.tournaments_completed} Icon={Trophy} wide={wide} />
        </View>}

      <View style={[styles.lowerGrid,wide && {flexDirection:'row'}]}><View style={styles.lowerColumn}>
      <View style={styles.sectionHeader}>
        <View><Eyebrow>ON THE CALENDAR</Eyebrow><Text style={styles.sectionTitle}>Upcoming tournaments</Text></View>
        <Pressable onPress={() => router.push("/(tabs)/tournaments")} accessibilityRole="button">
          <Text style={styles.seeAll}>SEE ALL <ArrowRight size={12} color={colors.accent} /></Text>
        </Pressable>
      </View>
      {tournamentsQuery.isLoading ? <Panel><Text style={styles.muted}>Loading tournaments…</Text></Panel> :
        tournamentsQuery.isError ? <Panel><StateMessage title="Tournaments unavailable" detail={tournamentsQuery.error.message} onRetry={() => void tournamentsQuery.refetch()} /></Panel> :
          firstTournament ? <TournamentCard item={firstTournament} onPress={() => router.push(`/tournament/${firstTournament.id}`)} /> :
            <Panel><Text style={styles.muted}>No upcoming tournaments right now. Check back soon.</Text></Panel>}

      </View><View style={styles.lowerColumn}><View style={styles.sectionHeader}>
        <View><Eyebrow>THE LEAGUE</Eyebrow><Text style={styles.sectionTitle}>Top players</Text></View>
        <Pressable onPress={() => router.push("/(tabs)/rankings")} accessibilityRole="button">
          <Text style={styles.seeAll}>RANKINGS <ArrowRight size={12} color={colors.accent} /></Text>
        </Pressable>
      </View>
      <Panel style={styles.leaderboard}>
        {rankingsQuery.isLoading ? <Text style={styles.muted}>Loading rankings…</Text> :
          rankingsQuery.isError ? <StateMessage title="Rankings unavailable" detail={rankingsQuery.error.message} onRetry={() => void rankingsQuery.refetch()} /> :
            topRanked.length > 0 ? topRanked.map((entry, index) => (
              <View key={`${entry.player_id ?? entry.rank}-${index}`} style={[styles.rankRow, index > 0 && styles.rowBorder]}>
                <Text style={styles.rankNumber}>{String(entry.rank).padStart(2, "0")}</Text>
                {entry.profile_photo_url ? <Image source={{uri:entry.profile_photo_url}} style={styles.avatar} contentFit="cover" /> : <View style={styles.avatar}><Text style={styles.avatarText}>{entry.player_name.split(' ').slice(0,2).map(s=>s[0]).join('').toUpperCase()}</Text></View>}
                <Text numberOfLines={1} style={styles.rankName}>{entry.player_name}</Text>
                <Text style={styles.points}>{entry.points.toLocaleString()} <Text style={styles.pointsUnit}>PTS</Text></Text>
              </View>
            )) : <Text style={styles.muted}>Rankings will appear here once results are published.</Text>}
      </Panel>
      </View></View>
    </Screen>
  );
}

function HeroCard({ onPress, wide }: { onPress: () => void; wide:boolean }) {
  const styles = useThemedStyles(createStyles);
  const reduceMotion = useReducedMotion();
  return (
    <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(420)} style={styles.heroWrap}>
      <Image source={require('../../assets/images/home-hero-table-tennis.webp')} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={wide ? 'center' : 'right center'} />
      <LinearGradient colors={wide ? ["#07121EF5", "#07121EE0", "#07121E7A", "#07121E33"] : ["#07121EEF", "#07121E9C", "#07121E66"]} locations={wide ? [0,0.3,0.62,1] : [0,0.6,1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.hero,wide && {minHeight:420,padding:36}]}>
        <View style={styles.heroContent}>
          <Text style={styles.heroEyebrow}>INDIA'S CORPORATE TABLE TENNIS LEAGUE</Text>
          <Text style={[styles.heroBrand,wide && {fontSize:82,lineHeight:90}]}>TTCL</Text>
          <Text style={[styles.heroTitle,wide && {fontSize:50,lineHeight:55}]}>Beyond the Boardroom.{'\n'}<Text style={{color:'#F15C38'}}>Battle at the Table.</Text></Text>
          <Text style={styles.heroCopy}>Connect <Text style={styles.heroAccent}> | </Text> Compete <Text style={styles.heroAccent}> | </Text> Conquer</Text>
          <View style={styles.heroActions}>
            <Pressable accessibilityRole="button" onPress={onPress} style={({pressed})=>[styles.heroButton,pressed && {opacity:0.8}]}><Text style={styles.heroButtonText}>Explore Events</Text><ArrowRight size={16} color="#FFFFFF" /></Pressable>
            <Pressable accessibilityRole="button" onPress={()=>router.push('/(tabs)/gallery')} style={({pressed})=>[styles.heroSecondary,pressed && {opacity:0.8}]}><Text style={styles.heroSecondaryText}>Watch Highlights</Text><ArrowRight size={16} color="#FFFFFF" /></Pressable>
          </View>
        </View>
      </LinearGradient>
    </Animated.View>
  );
}

function Stat({ label, value, Icon,wide }: { label: string; value?: string | number; Icon:typeof Trophy; wide:boolean }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Panel style={[styles.stat, {flexBasis:wide ? '23%' : '46%'}]}>
      <View style={styles.statIcon}><Icon size={23} color={colors.accent} /></View>
      <Text style={styles.statValue}>{value ?? "—"}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Panel>
  );
}

function TournamentCard({ item, onPress }: { item: Tournament; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Panel style={styles.tournamentCard}>
        {item.image_url ? (
          <Image source={{ uri: item.image_url }} style={styles.tournamentImage} contentFit="cover" />
        ) : (
          <View style={styles.tournamentImageFallback}><Trophy size={23} color={colors.accent} /></View>
        )}
        <View style={styles.tournamentInfo}>
          <Text style={styles.tournamentTitle} numberOfLines={2}>{item.title}</Text>
          <View style={styles.meta}><MapPin size={14} color={colors.accent} /><Text style={styles.metaText} numberOfLines={2}>{(item.venue || item.location || "Venue to be announced").split(/\s*\(map:/i)[0]}</Text></View>
          <View style={styles.meta}><CalendarDays size={12} color={colors.accent} /><Text style={styles.metaText}>{formatDateLabel(item.start_date)}</Text></View>
        </View>
        <ArrowRight size={18} color={colors.accent} />
      </Panel>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 35 },
  heroWrap: { borderRadius: radius.large, overflow: "hidden", marginBottom: 27 },
  hero: { minHeight: 340, borderRadius: radius.large, borderWidth: 1, borderColor: "#286078", padding: 20, justifyContent: "center" },
  heroContent: { zIndex: 2, maxWidth: "94%" },
  // The hero keeps its dark gradient in both themes, so its text stays light.
  heroEyebrow: { color: "#D2E5F3", fontSize: 10, fontWeight: "700", letterSpacing: 1.1, textTransform: "uppercase" },
  heroBrand: {color:'#FFFFFF',fontSize:52,lineHeight:60,fontWeight:'700',marginTop:12},
  heroTitle: { color: "#FFFFFF", fontSize: 31, lineHeight: 35, fontWeight: "700", marginTop: 8 },
  heroCopy: { color: "#D2E5F3", fontSize: 15, marginTop: 12, marginBottom: 20 },
  heroAccent:{color:'#F15C38'},
  heroActions:{flexDirection:'row',flexWrap:'wrap',gap:10,alignItems:'center'},
  heroButton: { minHeight: 44, alignSelf: "flex-start", paddingHorizontal: 16, borderRadius:8, backgroundColor:'#F15C38',flexDirection:'row',alignItems:'center',gap:8 },
  heroButtonText:{color:'#FFFFFF',fontSize:14,fontWeight:'700'},
  heroSecondary:{minHeight:44,alignSelf:'flex-start',backgroundColor:'#07121E40',borderColor:'#577487',borderWidth:1,borderRadius:8,paddingHorizontal:16,flexDirection:'row',alignItems:'center',gap:8},
  heroSecondaryText:{color:'#FFFFFF',fontSize:14,fontWeight:'700'},
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 13, marginTop: 2 },
  sectionTitle: { color: colors.text, fontSize: 23, fontWeight: "800", marginTop: 5 },
  seeAll: { color: colors.accent, fontSize: 12, fontWeight: "800", letterSpacing: 0.3, flexDirection: "row", alignItems: "center" },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 25 },
  stat: { flexGrow:1, minWidth:0, minHeight: 126, padding: 15, justifyContent: "space-between" },
  statIcon:{width:40,height:40,borderRadius:12,backgroundColor:colors.accentSoft,alignItems:'center',justifyContent:'center'},
  statValue: { color: colors.text, fontSize: 25, fontWeight: "900", marginTop: 8 },
  statLabel: { color: colors.textMuted, fontSize: 13, fontWeight: "600", marginTop:4 },
  muted: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  tournamentCard: { flexDirection: "row", alignItems: "center", gap: 13, padding: 13, marginBottom: 25 },
  tournamentImage: { width: 58, height: 64, borderRadius: 14, backgroundColor: colors.backgroundAlt },
  tournamentImageFallback: { width: 58, height: 64, borderRadius: 14, backgroundColor: colors.accentFaint, alignItems: "center", justifyContent: "center" },
  tournamentInfo: { flex: 1, gap: 6 },
  tournamentTitle: { color: colors.text, fontSize: 17, fontWeight: "800" },
  meta: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { color: colors.textMuted, fontSize: 13, flexShrink: 1 },
  lowerGrid:{gap:20},lowerColumn:{flex:1,minWidth:0},
  leaderboard: { paddingVertical: 5 },
  rankRow: { minHeight: 68, flexDirection: "row", alignItems: "center", gap: 10 },
  avatar:{width:42,height:42,borderRadius:21,backgroundColor:colors.accentSoft,alignItems:'center',justifyContent:'center'},avatarText:{color:colors.accent,fontSize:14,fontWeight:'800'},
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  rankNumber: { color: colors.accent, fontSize: 12, fontWeight: "900", width: 23 },
  rankName: { flex: 1, color: colors.text, fontSize: 15, fontWeight: "700" },
  points: { color: colors.text, fontSize: 15, fontWeight: "800" },
  pointsUnit: { color: colors.textMuted, fontSize: 10 },
});
