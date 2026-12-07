import { Redirect, router } from "expo-router";
import { Image } from "expo-image";
import { ArrowRight, CalendarDays, MapPin, Trophy, Users, Building2, Megaphone, Images } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useState } from "react";
import Animated, { FadeInDown, useReducedMotion } from "react-native-reanimated";
import { AppHeader } from "@/components/AppHeader";
import { Eyebrow, Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { StateMessage } from "@/components/StateMessage";
import { useAnnouncements, useGallery, useLeagueStats, useTournaments } from "@/lib/queries";
import { useAuth } from "@/lib/auth";
import { radius, ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";
import { formatDateLabel, formatVenue } from "@/lib/format";
import { Announcement, GalleryItem, Tournament } from "@/lib/types";

export default function HomeScreen() {
  const styles = useThemedStyles(createStyles);
  const { width } = useWindowDimensions();
  const wide = width >= 768;
  const { status } = useAuth();
  const leagueStats = useLeagueStats();
  const tournamentsQuery = useTournaments("upcoming");
  const announcementsQuery = useAnnouncements();
  const galleryQuery = useGallery();
  // Web equivalent: signed-in visitors on "/" are sent to their profile.
  if (status === "signedIn") return <Redirect href="/(tabs)/profile" />;
  const upcoming = tournamentsQuery.data
    ?.filter((item) => item.registration_status === "upcoming" && item.start_date && new Date(item.start_date).getTime() > Date.now())
    .sort((a, b) => new Date(a.start_date!).getTime() - new Date(b.start_date!).getTime()).slice(0, 3) ?? [];
  const announcements = (announcementsQuery.data ?? []).filter(item => item.published).slice(0, 2);
  const gallery = (galleryQuery.data ?? []).slice(0, 3);

  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader />
      <HeroCard onPress={() => router.push("/(tabs)/tournaments")} wide={wide} />

      <SectionHeading eyebrow="THE LEAGUE, SO FAR" title="At a glance" />
      {leagueStats.isError ? <Panel><StateMessage title="League stats unavailable" detail={leagueStats.error.message} onRetry={() => void leagueStats.refetch()} /></Panel> :
        <View style={styles.statsGrid}>
          <Stat label="Events conducted" value={leagueStats.data?.events_conducted} Icon={CalendarDays} wide={wide} />
          <Stat label="Registered players" value={leagueStats.data?.registered_players} Icon={Users} wide={wide} />
          <Stat label="Organisations" value={leagueStats.data?.organisations} Icon={Building2} wide={wide} />
          <Stat label="Completed tournaments" value={leagueStats.data?.tournaments_completed} Icon={Trophy} wide={wide} />
        </View>}

      <View style={styles.section}>
      <SectionHeading eyebrow="ON THE CALENDAR" title="Upcoming tournaments" action="See all" onPress={() => router.push('/(tabs)/tournaments')} />
      {tournamentsQuery.isLoading ? <Panel><Text style={styles.muted}>Loading tournaments…</Text></Panel> :
        tournamentsQuery.isError ? <Panel><StateMessage title="Tournaments unavailable" detail={tournamentsQuery.error.message} onRetry={() => void tournamentsQuery.refetch()} /></Panel> :
          upcoming.length ? <View style={[styles.featureGrid, wide && {flexDirection:'row'}]}>{upcoming.map(item => <TournamentCard key={item.id} item={item} onPress={() => router.push(`/tournament/${item.id}`)} />)}</View> :
            <Panel><Text style={styles.muted}>No upcoming tournaments right now. Check back soon.</Text></Panel>}
      </View>

      <View style={styles.section}>
        <SectionHeading eyebrow="FROM THE LEAGUE" title="Latest announcements" action="See all" onPress={() => router.push('/(tabs)/announcements')} />
        {announcementsQuery.isLoading ? <Panel><Text style={styles.muted}>Loading league news…</Text></Panel> : announcementsQuery.isError ? <Panel><StateMessage title="News unavailable" onRetry={() => void announcementsQuery.refetch()} /></Panel> : announcements.length ?
          <View style={[styles.featureGrid,wide && {flexDirection:'row'}]}>{announcements.map(item => <AnnouncementCard key={item.id} item={item} />)}</View> :
          <Panel style={styles.emptyPanel}><Megaphone size={21} color={styles.seeAll.color} /><Text style={styles.muted}>New announcements will appear here.</Text></Panel>}
      </View>
      <View style={styles.section}>
        <SectionHeading eyebrow="BEYOND THE SCORE" title="League highlights" action="Gallery" onPress={() => router.push('/(tabs)/gallery')} />
        {galleryQuery.isLoading ? <Panel><Text style={styles.muted}>Loading highlights…</Text></Panel> : galleryQuery.isError ? <Panel><StateMessage title="Highlights unavailable" onRetry={() => void galleryQuery.refetch()} /></Panel> : gallery.length ?
          <View style={styles.galleryGrid}>{gallery.map(item => <HighlightCard key={item.id} item={item} />)}</View> :
          <Panel style={styles.emptyPanel}><Images size={21} color={styles.seeAll.color} /><Text style={styles.muted}>Tournament photographs and highlights will appear here.</Text></Panel>}
      </View>
    </Screen>
  );
}

function SectionHeading({eyebrow,title,action,onPress}:{eyebrow:string;title:string;action?:string;onPress?:()=>void}) {
  const styles=useThemedStyles(createStyles);
  const {colors}=useTheme();
  return <View style={styles.sectionHeader}><View style={styles.sectionHeadingText}><Eyebrow>{eyebrow}</Eyebrow><Text style={styles.sectionTitle}>{title}</Text></View>{action && onPress && <Pressable accessibilityRole="button" onPress={onPress} style={styles.sectionAction}><Text style={styles.seeAll}>{action}</Text><ArrowRight size={14} color={colors.accent}/></Pressable>}</View>;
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
      <View style={styles.statTop}><Text style={styles.statValue}>{value ?? "—"}</Text><View style={styles.statIcon}><Icon size={18} color={colors.accent} /></View></View>
      <Text style={styles.statLabel}>{label}</Text>
    </Panel>
  );
}

function TournamentCard({ item, onPress }: { item: Tournament; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [failed,setFailed]=useState(false);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.featureCard}>
      <View style={styles.tournamentCard}>
        <View style={styles.poster}>
          <Image source={item.image_url && !failed ? {uri:item.image_url} : require('../../assets/images/home-hero-table-tennis.webp')} style={StyleSheet.absoluteFill} contentFit="cover" onError={()=>setFailed(true)} />
          <LinearGradient colors={['#07132222','#071322CC']} style={StyleSheet.absoluteFill}/>
          <View style={styles.posterTop}><View style={styles.posterBadge}><View style={styles.statusDot}/><Text style={styles.posterBadgeText}>UPCOMING</Text></View><Text style={styles.posterBrand}>TTCL</Text></View>
          {!item.image_url || failed ? <Text style={styles.posterTitle} numberOfLines={2}>{item.title}</Text> : null}
        </View>
        <View style={styles.tournamentInfo}>
          {item.image_url && !failed ? <Text style={styles.tournamentTitle} numberOfLines={2}>{item.title}</Text> : null}
          <View style={styles.meta}><MapPin size={14} color={colors.accent} /><Text style={styles.metaText} numberOfLines={2}>{formatVenue(item.venue,item.location)}</Text></View>
          <View style={styles.meta}><CalendarDays size={12} color={colors.accent} /><Text style={styles.metaText}>{formatDateLabel(item.start_date)}</Text></View>
          <View style={styles.cardFooter}><Text style={styles.seeAll}>View tournament</Text><ArrowRight size={16} color={colors.accent}/></View>
        </View>
      </View>
    </Pressable>
  );
}

function AnnouncementCard({item}:{item:Announcement}) {
  const styles=useThemedStyles(createStyles);const {colors}=useTheme();const [failed,setFailed]=useState(false);
  return <Pressable style={styles.featureCard} accessibilityRole="button" onPress={()=>router.push('/(tabs)/announcements')}><Panel style={styles.newsCard}>
    <View style={styles.newsImage}>{item.flyer_url && !failed ? <Image source={{uri:item.flyer_url}} style={StyleSheet.absoluteFill} contentFit="cover" onError={()=>setFailed(true)} /> : <Megaphone size={25} color={colors.accent}/>}</View>
    <View style={styles.newsCopy}><Text style={styles.tournamentTitle} numberOfLines={2}>{item.title}</Text><Text style={styles.metaText}>{formatDateLabel(item.event_date)}</Text>{item.description && <Text numberOfLines={2} style={styles.muted}>{item.description}</Text>}</View><ArrowRight size={17} color={colors.accent}/>
  </Panel></Pressable>;
}

function HighlightCard({item}:{item:GalleryItem}) {
  const styles=useThemedStyles(createStyles);const {colors}=useTheme();const [failed,setFailed]=useState(false);
  return <Pressable accessibilityRole="button" accessibilityLabel={`View ${item.title ?? 'league highlight'} in gallery`} style={styles.highlight} onPress={()=>router.push('/(tabs)/gallery')}>
    {!failed ? <Image source={{uri:item.image_url}} style={StyleSheet.absoluteFill} contentFit="cover" onError={()=>setFailed(true)}/> : <Images color={colors.accent} size={26}/>}
    <View style={styles.highlightCaption}><Text numberOfLines={2} style={styles.highlightText}>{item.title || 'TTCL highlights'}</Text></View>
  </Pressable>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 35 },
  heroWrap: { borderRadius: radius.large, overflow: "hidden", marginBottom: 20 },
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
  section: { marginTop: 20 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap:8, marginBottom: 12 },
  sectionHeadingText:{flex:1,minWidth:0},
  sectionTitle: { color: colors.text, fontSize: 21, fontWeight: "800", marginTop: 4, letterSpacing:-0.3 },
  sectionAction:{minHeight:44,alignItems:'center',flexDirection:'row',gap:5},
  seeAll: { color: colors.accent, fontSize: 12, fontWeight: "800" },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stat: { flexGrow:1, minWidth:0, minHeight: 84, padding: 11, justifyContent: "space-between", borderRadius:14 },
  statTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:4},
  statIcon:{width:32,height:32,borderRadius:9,backgroundColor:colors.accentSoft,alignItems:'center',justifyContent:'center'},
  statValue: { color: colors.text, fontSize: 25, fontWeight: "800" },
  statLabel: { color: colors.textMuted, fontSize: 12, fontWeight: "600", marginTop:5 },
  muted: { color: colors.textMuted, fontSize: 13, lineHeight: 19, flexShrink:1 },
  featureGrid:{gap:12},featureCard:{flex:1,minWidth:0},
  tournamentCard: { overflow:'hidden',borderRadius:18,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border },
  poster:{minHeight:140,padding:14,justifyContent:'space-between',backgroundColor:'#10243A',overflow:'hidden'},
  posterTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  posterBrand:{fontSize:15,fontWeight:'900',color:'#FFFFFF',letterSpacing:1.1},
  posterBadge:{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:6,backgroundColor:'#081422DD',borderRadius:7,paddingHorizontal:9,paddingVertical:6},
  statusDot:{width:7,height:7,borderRadius:4,backgroundColor:'#46D8B2'},
  posterBadgeText:{fontSize:10,color:'#C5F9E9',fontWeight:'800',letterSpacing:0.7},
  posterTitle:{fontSize:23,fontWeight:'800',color:'#FFFFFF',lineHeight:28,marginTop:18},
  tournamentInfo: { padding:14, gap: 8 },
  tournamentTitle: { color: colors.text, fontSize: 16, fontWeight: "800",lineHeight:21 },
  meta: { flexDirection: "row", alignItems: "center", gap: 7 },
  metaText: { color: colors.textMuted, fontSize: 13, flexShrink: 1 },
  cardFooter:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderTopWidth:1,borderColor:colors.border,paddingTop:10,marginTop:3,minHeight:36},
  emptyPanel:{flexDirection:'row',alignItems:'center',gap:12,padding:14},
  newsCard:{flexDirection:'row',alignItems:'center',gap:12,padding:12,flex:1},
  newsImage:{width:68,height:80,borderRadius:10,overflow:'hidden',backgroundColor:colors.accentFaint,alignItems:'center',justifyContent:'center'},
  newsCopy:{flex:1,minWidth:0,gap:4},
  galleryGrid:{flexDirection:'row',gap:8},
  highlight:{flex:1,minWidth:0,height:125,borderRadius:12,backgroundColor:colors.surface,overflow:'hidden',alignItems:'center',justifyContent:'center'},
  highlightCaption:{position:'absolute',bottom:0,left:0,right:0,backgroundColor:'#071322CC',padding:8},
  highlightText:{color:'#FFFFFF',fontSize:11,fontWeight:'700'},
});
