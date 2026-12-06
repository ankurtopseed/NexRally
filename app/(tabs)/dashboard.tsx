import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { LayoutDashboard,CalendarDays,ListChecks,ShieldCheck,HandHeart,ClipboardList,Users,Trophy,Download,UserCog,Settings,Images,Megaphone,Handshake,Package } from 'lucide-react-native';
import { MatchDeskWorkspace } from './match-desk';
import { AdminNativeLists } from '@/components/AdminNativeLists';
import { ActionButton } from "@/components/ActionButton";
import { AnnouncementAdmin } from "@/components/AnnouncementAdmin";
import { AppHeader } from "@/components/AppHeader";
import { Eyebrow, PageHeading, Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { StateMessage } from "@/components/StateMessage";
import { apiRequest, authedRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateLabel } from "@/lib/format";
import { SiteSettings } from "@/lib/types";
import { ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";

// Module list mirrors the web AdminPage `modulesFor(superAdmin)`; the web's
// disabled payment-review module is omitted there and here.
type ModuleId =
  | "overview" | "events" | "matches" | "officials" | "volunteers" | "attendance"
  | "players" | "registrations" | "rankings" | "ranking-import"
  | "manage-users" | "administrators" | "organisation-packages" | "settings"
  | "manage-gallery" | "announcements" | "manage-sponsors";

type Module = { id: ModuleId; label: string; group: string; heading: string; description: string; webOnly?: boolean };

function modulesFor(superAdmin: boolean): Module[] {
  const operations = "Tournament Operations";
  const players = "Player Management";
  const admin = "Administration";
  const content = "Content Management";
  return [
    { id: "overview", label: "Overview", group: operations, heading: superAdmin ? "Super Admin Dashboard" : "Tournament Admin Dashboard", description: "Review tournament activity and league operations." },
    { id: "events", label: "Tournaments", group: operations, heading: "Tournament Management", description: "Manage tournament dates, categories and entry fees.", webOnly: true },
    { id: "matches", label: "Matches & scores", group: operations, heading: "Match Management", description: "Manage draws, match assignments and results.", webOnly: true },
    { id: "officials", label: "Officials", group: operations, heading: "Referee & Umpire Management", description: "Assign officials and manage draw-edit access.", webOnly: true },
    { id: "volunteers", label: "Volunteers", group: operations, heading: "Tournament Volunteers", description: "Manage the volunteers assigned to each tournament.", webOnly: true },
    ...(superAdmin ? [{ id: "attendance", label: "Attendance", group: operations, heading: "Tournament Attendance", description: "Track check-ins and meal coupon redemption.", webOnly: true } as const] : []),
    { id: "players", label: "Players", group: players, heading: "Player Management", description: "Find player profiles and review verification status." },
    { id: "registrations", label: "Registrations", group: players, heading: "Tournament Registrations", description: "Manage player entries and tournament participation." },
    ...(superAdmin ? [
      { id: "rankings", label: "Rankings", group: players, heading: "Player Rankings", description: "Record ranking results and verify standings.", webOnly: true },
      { id: "ranking-import", label: "Historical ranking import", group: players, heading: "Historical Ranking Import", description: "Upload, review and manage historical Excel rankings.", webOnly: true },
    ] as const : []),
    { id: "manage-users", label: "Manage users", group: admin, heading: "User Management", description: "Manage accounts and role assignments.", webOnly: true },
    ...(superAdmin ? [
      { id: "administrators", label: "Administrators", group: admin, heading: "Tournament Administrators", description: "Manage administrator accounts and tournament access." },
      { id: "organisation-packages", label: "Organisation packages", group: admin, heading: "Organisation Packages", description: "Review organisation membership payments." },
      { id: "settings", label: "Settings", group: admin, heading: "Site Settings", description: "Manage public contact details and social links." },
    ] as const : []),
    { id: "manage-gallery", label: "Gallery", group: content, heading: "Gallery Management", description: "Manage tournament photos and videos.", webOnly: true },
    ...(superAdmin ? [
      { id: "announcements", label: "Announcements", group: content, heading: "Announcement Management", description: "Manage public tournament announcements." },
      { id: "manage-sponsors", label: "Sponsors", group: content, heading: "Sponsor Management", description: "Manage sponsors and promotional placements.", webOnly: true },
    ] as const : []),
  ];
}

type AdminDashboard = {
  totals: { players: number; events: number; organisations: number; registrations: number };
  organisations: { name: string; players: number }[];
  upcoming_events: { id: number; name: string; starts_at: string }[];
};

type AdminPlayerRow = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  mobile_number?: string;
  organisation_name: string | null;
  is_verified: boolean;
  city?: string | null;
};

type RegistrationRow = {
  id: number;
  event_id: number;
  event_name: string;
  player_name: string;
  email: string;
  organisation: string;
  status: string;
};

type PackagePayment = {
  id: number;
  organisation_name: string;
  applicant_name: string;
  applicant_email: string;
  amount: number;
  payment_reference: string;
  submitted_at: string;
};

type Staff = { id: number; email: string; role: "admin" | "match_referee" | "umpire"; city?: string | null; mobile_number?: string | null };

const PAGE_SIZE = 10;

export default function DashboardScreen() {
  const styles = useThemedStyles(createStyles);
  const {colors}=useTheme();const {width}=useWindowDimensions();const wide=width>=860;
  const { status, player } = useAuth();
  const role = player?.role;
  const isAdmin = status === "signedIn" && (role === "admin" || role === "super_admin");
  const superAdmin = status === "signedIn" && role === "super_admin";
  const modules = modulesFor(superAdmin);
  const {module:requested}=useLocalSearchParams<{module?:string}>();
  const [moduleId, setModuleId] = useState<ModuleId>("overview");
  const [navOpen,setNavOpen]=useState(false);
  useEffect(()=>{if(typeof requested==='string'&&modulesFor(superAdmin).some(m=>m.id===requested))setModuleId(requested as ModuleId)},[requested,superAdmin]);
  const module = modules.find((item) => item.id === moduleId) ?? modules[0];

  if (status === "loading") return null;
  // Web equivalent: /admin redirects non-admin roles to "/".
  if (!isAdmin) {
    return <Redirect href={status === "signedIn" ? "/(tabs)/profile" : "/(tabs)/home"} />;
  }

  const groups = [...new Set(modules.map((item) => item.group))];
  const icons:Record<ModuleId,typeof LayoutDashboard>={overview:LayoutDashboard,events:CalendarDays,matches:ListChecks,officials:ShieldCheck,volunteers:HandHeart,attendance:ClipboardList,players:Users,registrations:ClipboardList,rankings:Trophy,'ranking-import':Download,'manage-users':UserCog,administrators:ShieldCheck,'organisation-packages':Package,settings:Settings,'manage-gallery':Images,announcements:Megaphone,'manage-sponsors':Handshake};
  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader name={player?.first_name} />
      <View style={[styles.workspace,wide&&{flexDirection:'row'}]}><View style={[styles.sidebar,wide&&{width:242}]}>
      <Text style={styles.sidebarTitle}>TTCL {superAdmin?'Super Admin':'Admin'}</Text><Text style={styles.sidebarCaption}>TOURNAMENT CONTROL CENTRE</Text>
      {!wide&&<ActionButton title={navOpen?'Close dashboard menu':`Menu · ${module.label}`} variant="secondary" onPress={()=>setNavOpen(v=>!v)}/>}
      {(wide||navOpen)&&groups.map((group) => (
        <View key={group} style={styles.moduleGroup}>
          <Text style={styles.groupLabel}>{group.toUpperCase()}</Text>
          <View style={[styles.moduleRow,wide?{flexDirection:'column'}:{flexDirection:'row',flexWrap:'wrap'}]}>
            {modules.filter((item) => item.group === group).map((item) => {const Icon=icons[item.id];return (
              <Pressable key={item.id} accessibilityRole="tab" accessibilityState={{ selected: item.id === module.id }}
                onPress={() => {setModuleId(item.id);setNavOpen(false)}} style={[styles.moduleChip, item.id === module.id && styles.moduleChipActive]}>
                <Icon size={18} color={item.id===module.id?colors.accent:colors.textMuted}/>
                <Text style={[styles.moduleChipLabel, item.id === module.id && styles.moduleChipLabelActive]}>{item.label}</Text>
              </Pressable>
            )})}
          </View>
        </View>
      ))}
      </View><View style={[styles.moduleBody,wide?{flex:1,width:undefined}:{width:'100%'}]}>
      <Eyebrow>{module.group} / {module.label}</Eyebrow><PageHeading title={module.heading} subtitle={module.description}/>
        {module.id === 'matches' ? <MatchDeskWorkspace/> : module.webOnly ? <AdminNativeLists key={module.id} module={module.id} superAdmin={superAdmin}/> : module.id === "overview" ? <OverviewModule enabled={isAdmin} />
          : module.id === "players" ? <PlayersModule enabled={isAdmin} />
          : module.id === "registrations" ? <RegistrationsModule enabled={isAdmin} />
          : module.id === "administrators" ? <AdministratorsModule enabled={superAdmin} />
          : module.id === "organisation-packages" ? <PackageReviewModule enabled={superAdmin} />
          : module.id === "settings" ? <SettingsModule enabled={superAdmin} />
          : module.id === "announcements" ? <AnnouncementAdmin enabled={superAdmin} />
          : null}
      </View></View>
    </Screen>
  );
}

function OverviewModule({ enabled }: { enabled: boolean }) {
  const styles = useThemedStyles(createStyles);
  const [metricWidth,setMetricWidth]=useState(0);
  const query = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => authedRequest<AdminDashboard>("/api/admin/dashboard"),
    enabled,
  });
  if (query.isLoading) return <Panel><Text style={styles.body}>Loading dashboard…</Text></Panel>;
  if (query.isError) return <Panel><StateMessage title="Dashboard unavailable" detail={query.error.message} onRetry={() => void query.refetch()} /></Panel>;
  const dashboard = query.data;
  if (!dashboard) return null;
  return (
    <>
      <View style={styles.totalsGrid} onLayout={e=>setMetricWidth(e.nativeEvent.layout.width)}>
        <TotalCard label="PLAYERS" value={dashboard.totals.players} Icon={Users} wide={metricWidth>=660}/>
        <TotalCard label="TOURNAMENTS" value={dashboard.totals.events} Icon={Trophy} wide={metricWidth>=660}/>
        <TotalCard label="ORGANISATIONS" value={dashboard.totals.organisations} Icon={Handshake} wide={metricWidth>=660}/>
        <TotalCard label="REGISTRATIONS" value={dashboard.totals.registrations} Icon={ClipboardList} wide={metricWidth>=660}/>
      </View>
      <Panel style={styles.panel}>
        <Eyebrow>ORGANISATION ROSTER</Eyebrow>
        {dashboard.organisations.length ? dashboard.organisations.map((organisation) => (
          <View key={organisation.name} style={styles.listRow}>
            <Text style={styles.listRowTitle}>{organisation.name}</Text>
            <Text style={styles.listRowValue}>{organisation.players} players</Text>
          </View>
        )) : <Text style={styles.body}>Organisations will appear as players join tournaments.</Text>}
      </Panel>
      <Panel style={styles.panel}>
        <Eyebrow>UPCOMING TOURNAMENTS</Eyebrow>
        {dashboard.upcoming_events.length ? dashboard.upcoming_events.map((event) => (
          <View key={event.id} style={styles.listRow}>
            <Text style={styles.listRowTitle}>{event.name}</Text>
            <Text style={styles.listRowValue}>{formatDateLabel(event.starts_at)}</Text>
          </View>
        )) : <Text style={styles.body}>No upcoming tournaments assigned.</Text>}
      </Panel>
    </>
  );
}

function TotalCard({ label, value,Icon,wide }: { label: string; value: number;Icon:typeof Users;wide:boolean }) {
  const styles = useThemedStyles(createStyles);
  const {colors}=useTheme();
  return (
    <Panel style={[styles.totalCard,{flexBasis:wide?'22%':'46%'}]}>
      <Icon size={23} color={colors.accent}/>
      <Text style={styles.totalValue}>{value}</Text>
      <Text style={styles.totalLabel}>{label}</Text>
    </Panel>
  );
}

function PlayersModule({ enabled }: { enabled: boolean }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["admin-players", search, page],
    queryFn: () => {
      const params = new URLSearchParams({ search, offset: String((page - 1) * PAGE_SIZE), limit: String(PAGE_SIZE + 1) });
      return authedRequest<AdminPlayerRow[]>(`/api/admin/players?${params.toString()}`);
    },
    enabled,
  });
  const rows = query.data?.slice(0, PAGE_SIZE) ?? [];
  const hasMore = (query.data?.length ?? 0) > PAGE_SIZE;
  return (
    <>
      <TextInput
        value={search}
        onChangeText={(text) => { setSearch(text); setPage(1); }}
        placeholder="Search players by name, email or organisation"
        placeholderTextColor={colors.placeholder}
        style={styles.search}
        accessibilityLabel="Search players"
      />
      {query.isLoading ? <Panel><Text style={styles.body}>Loading players…</Text></Panel> :
        query.isError ? <Panel><StateMessage title="Players unavailable" detail={query.error.message} onRetry={() => void query.refetch()} /></Panel> :
          rows.length ? rows.map((row) => (
            <Panel key={row.id} style={styles.rowCard}>
              <Text style={styles.listRowTitle}>{row.first_name} {row.last_name}</Text>
              <Text style={styles.body}>{row.email}{row.mobile_number ? ` · ${row.mobile_number}` : ""}</Text>
              <Text style={styles.body}>{row.organisation_name ?? "No organisation"}{row.city ? ` · ${row.city}` : ""}</Text>
              <Text style={row.is_verified ? styles.verified : styles.unverified}>{row.is_verified ? "VERIFIED" : "NOT VERIFIED"}</Text>
            </Panel>
          )) : <Panel><Text style={styles.body}>No players match this search.</Text></Panel>}
      <Pager page={page} hasMore={hasMore} onChange={setPage} />
    </>
  );
}

function RegistrationsModule({ enabled }: { enabled: boolean }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const client=useQueryClient();
  const update=useMutation({mutationFn:({id,status}:{id:number;status:'confirmed'|'waitlisted'})=>authedRequest(`/api/admin/registrations/${id}`,{method:'PUT',body:JSON.stringify({status})}),retry:false,onSuccess:()=>client.invalidateQueries({queryKey:['admin-registrations']})});
  const query = useQuery({
    queryKey: ["admin-registrations", search, page],
    queryFn: () => {
      const params = new URLSearchParams({ search, offset: String((page - 1) * PAGE_SIZE), limit: String(PAGE_SIZE + 1) });
      return authedRequest<RegistrationRow[]>(`/api/admin/registrations?${params.toString()}`);
    },
    enabled,
  });
  const rows = query.data?.slice(0, PAGE_SIZE) ?? [];
  const hasMore = (query.data?.length ?? 0) > PAGE_SIZE;
  return (
    <>
      <TextInput
        value={search}
        onChangeText={(text) => { setSearch(text); setPage(1); }}
        placeholder="Search registrations by player, event or organisation"
        placeholderTextColor={colors.placeholder}
        style={styles.search}
        accessibilityLabel="Search registrations"
      />
      {query.isLoading ? <Panel><Text style={styles.body}>Loading registrations…</Text></Panel> :
        query.isError ? <Panel><StateMessage title="Registrations unavailable" detail={query.error.message} onRetry={() => void query.refetch()} /></Panel> :
          rows.length ? rows.map((row) => (
            <Panel key={row.id} style={styles.rowCard}>
              <Text style={styles.listRowTitle}>{row.player_name}</Text>
              <Text style={styles.body}>{row.event_name}</Text>
              <Text style={styles.body}>{row.email} · {row.organisation || "No organisation"}</Text>
              <Text style={styles.statusLabel}>{row.status.toUpperCase()}</Text>
              {['confirmed','waitlisted'].includes(row.status)&&<ActionButton title={row.status==='confirmed'?'Waitlist':'Confirm'} variant="secondary" disabled={update.isPending} onPress={()=>update.mutate({id:row.id,status:row.status==='confirmed'?'waitlisted':'confirmed'})}/>}
            </Panel>
          )) : <Panel><Text style={styles.body}>No registrations match this search.</Text></Panel>}
      <Pager page={page} hasMore={hasMore} onChange={setPage} />
      {update.error&&<Text style={styles.error} accessibilityRole="alert">{update.error.message}</Text>}
    </>
  );
}

function Pager({ page, hasMore, onChange }: { page: number; hasMore: boolean; onChange: (page: number) => void }) {
  const styles = useThemedStyles(createStyles);
  if (page === 1 && !hasMore) return null;
  return (
    <View style={styles.pager}>
      <ActionButton title="PREVIOUS" variant="secondary" disabled={page === 1} onPress={() => onChange(page - 1)} style={styles.pagerButton} />
      <Text style={styles.pagerLabel}>PAGE {page}</Text>
      <ActionButton title="NEXT" variant="secondary" disabled={!hasMore} onPress={() => onChange(page + 1)} style={styles.pagerButton} />
    </View>
  );
}

function AdministratorsModule({ enabled }: { enabled: boolean }) {
  const styles = useThemedStyles(createStyles);
  const query = useQuery({
    queryKey: ["admin-administrators"],
    queryFn: () => authedRequest<Staff[]>("/api/admin/administrators"),
    enabled,
  });
  return (
    <Panel style={styles.panel}>
      <Eyebrow>ADMINISTRATORS</Eyebrow>
      {query.isLoading ? <Text style={styles.body}>Loading administrators…</Text> :
        query.isError ? <StateMessage title="Administrators unavailable" detail={query.error.message} onRetry={() => void query.refetch()} /> :
          query.data?.length ? query.data.map((admin) => (
            <View key={admin.id} style={styles.listRow}>
              <Text style={styles.listRowTitle}>{admin.email}</Text>
              <Text style={styles.listRowValue}>Administrator</Text>
            </View>
          )) : <Text style={styles.body}>No tournament administrators invited yet.</Text>}
      <Text style={styles.hint}>Inviting and assigning administrators is managed in the web dashboard.</Text>
    </Panel>
  );
}

function PackageReviewModule({ enabled }: { enabled: boolean }) {
  const styles = useThemedStyles(createStyles);
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["admin-package-orders"],
    queryFn: () => authedRequest<PackagePayment[]>("/api/organisations/admin/package-orders"),
    enabled,
  });
  const reviewMutation = useMutation({
    mutationFn: ({ payment, decision }: { payment: PackagePayment; decision: "confirm" | "reject" }) =>
      authedRequest(`/api/organisations/admin/package-orders/${payment.id}/${decision}`, { method: "POST" }),
    retry: false,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-package-orders"] });
    },
  });
  const review = (payment: PackagePayment, decision: "confirm" | "reject") => {
    const prompt = decision === "confirm"
      ? `Confirm ₹${payment.amount} from ${payment.payment_reference} for ${payment.organisation_name}, and activate the organisation only after verifying the payment in the TTCL merchant account?`
      : `Reject UPI reference ${payment.payment_reference} for ${payment.organisation_name}?`;
    const run = () => reviewMutation.mutate({ payment, decision });
    if (Platform.OS === "web") {
      if (globalThis.confirm(prompt)) run();
    } else {
      Alert.alert(decision === "confirm" ? "Verify & activate?" : "Reject payment?", prompt, [
        { text: "Cancel", style: "cancel" },
        { text: decision === "confirm" ? "Verify & activate" : "Reject", style: decision === "confirm" ? "default" : "destructive", onPress: run },
      ]);
    }
  };
  return (
    <>
      {query.isLoading ? <Panel><Text style={styles.body}>Loading package payments…</Text></Panel> :
        query.isError ? <Panel><StateMessage title="Package payments unavailable" detail={query.error.message} onRetry={() => void query.refetch()} /></Panel> :
          query.data?.length ? query.data.map((payment) => (
            <Panel key={payment.id} style={styles.rowCard}>
              <Text style={styles.listRowTitle}>{payment.organisation_name}</Text>
              <Text style={styles.body}>{payment.applicant_name} · {payment.applicant_email}</Text>
              <Text style={styles.body}>₹{payment.amount.toLocaleString("en-IN")} · Ref {payment.payment_reference}</Text>
              <Text style={styles.body}>Submitted {new Date(payment.submitted_at).toLocaleString("en-IN")}</Text>
              <View style={styles.reviewActions}>
                <ActionButton title="VERIFY & ACTIVATE" onPress={() => review(payment, "confirm")} loading={reviewMutation.isPending && reviewMutation.variables?.payment.id === payment.id && reviewMutation.variables.decision === "confirm"} style={styles.reviewButton} />
                <ActionButton title="REJECT" variant="secondary" onPress={() => review(payment, "reject")} loading={reviewMutation.isPending && reviewMutation.variables?.payment.id === payment.id && reviewMutation.variables.decision === "reject"} style={styles.reviewButton} />
              </View>
            </Panel>
          )) : <Panel><Text style={styles.body}>No organisation package payments are awaiting verification.</Text></Panel>}
      {reviewMutation.isError ? <Text accessibilityRole="alert" style={styles.error}>{reviewMutation.error.message}</Text> : null}
      <Text style={styles.hint}>Confirm only after independently checking the reference in the TTCL merchant account. An organisation is created or renewed for 365 days after verification.</Text>
    </>
  );
}

function SettingsModule({ enabled }: { enabled: boolean }) {
  const styles = useThemedStyles(createStyles);
  const [draft, setDraft] = useState<SiteSettings | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["site-settings"],
    queryFn: () => apiRequest<SiteSettings>("/api/public/settings"),
    enabled,
  });
  useEffect(() => {
    if (query.data && !draft) setDraft(query.data);
  }, [query.data, draft]);
  const saveMutation = useMutation({
    mutationFn: () => authedRequest<SiteSettings>("/api/admin/settings", {
      method: "PUT",
      body: JSON.stringify({
        instagram_url: draft?.instagram_url ?? "",
        youtube_url: draft?.youtube_url ?? "",
        contact_email: draft?.contact_email ?? "",
        about_text: draft?.about_text ?? "",
      }),
    }),
    retry: false,
    onSuccess: (saved) => {
      setDraft(saved);
      setNotice("Site settings saved.");
    },
  });
  if (query.isLoading) return <Panel><Text style={styles.body}>Loading site settings…</Text></Panel>;
  if (query.isError) return <Panel><StateMessage title="Settings unavailable" detail={query.error.message} onRetry={() => void query.refetch()} /></Panel>;
  return (
    <Panel style={styles.panel}>
      <Eyebrow>HOMEPAGE & SOCIAL CONFIGURATION</Eyebrow>
      <SettingsField label="INSTAGRAM URL" value={draft?.instagram_url ?? ""} onChange={(instagram_url) => setDraft((current) => ({ ...current, instagram_url }))} />
      <SettingsField label="YOUTUBE URL" value={draft?.youtube_url ?? ""} onChange={(youtube_url) => setDraft((current) => ({ ...current, youtube_url }))} />
      <SettingsField label="PUBLIC CONTACT EMAIL" value={draft?.contact_email ?? ""} onChange={(contact_email) => setDraft((current) => ({ ...current, contact_email }))} />
      <SettingsField label="ABOUT TTCL" value={draft?.about_text ?? ""} multiline onChange={(about_text) => setDraft((current) => ({ ...current, about_text }))} />
      {saveMutation.isError ? <Text accessibilityRole="alert" style={styles.error}>{saveMutation.error.message}</Text> : null}
      {notice ? <Text accessibilityRole="status" style={styles.success}>{notice}</Text> : null}
      <ActionButton title="SAVE SITE SETTINGS" onPress={() => saveMutation.mutate()} loading={saveMutation.isPending} />
    </Panel>
  );
}

function SettingsField({ label, value, onChange, multiline = false }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} multiline={multiline} autoCapitalize="none" style={[styles.input, multiline && styles.multiline]} accessibilityLabel={label} />
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 35 },
  workspace:{gap:20,alignItems:'flex-start'},sidebar:{width:'100%',borderWidth:1,borderColor:colors.border,borderRadius:14,backgroundColor:colors.backgroundAlt,padding:14},sidebarTitle:{fontSize:18,fontWeight:'800',color:colors.text,marginBottom:4},sidebarCaption:{color:colors.accent,fontSize:10,fontWeight:'800',letterSpacing:1,marginBottom:17},
  moduleGroup: { marginBottom: 10 },
  groupLabel: { color: colors.textMuted, fontSize: 12, letterSpacing: 1.3, fontWeight: "900", marginBottom: 6 },
  moduleRow: { gap: 7, paddingRight: 10 },
  moduleChip: { flexDirection:'row',alignItems:'center',gap:9,minHeight:42,paddingHorizontal: 10, paddingVertical: 9, borderRadius: 8, borderWidth: 1, borderColor: 'transparent', backgroundColor: colors.backgroundAlt },
  moduleChipActive: { borderColor: colors.accent, backgroundColor: colors.surfaceRaised },
  moduleChipLabel: { color: colors.textMuted, fontSize: 13, fontWeight: "700",flexShrink:1 },
  moduleChipLabelActive: { color: colors.accent },
  moduleBody: { flex:1,minWidth:0,width:'100%',gap:8 },
  panel: { gap: 11, marginBottom: 12 },
  rowCard: { gap: 7, padding: 14, marginBottom: 10 },
  totalsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 12 },
  totalCard: { minWidth:0,minHeight: 125, padding: 16, justifyContent: "space-between", flexGrow: 1,borderColor:colors.accentBorder },
  totalValue: { color: colors.text, fontSize: 30, fontWeight: "900",fontVariant:['tabular-nums'] },
  totalLabel: { color: colors.textMuted, fontSize: 12, letterSpacing: 1.1, fontWeight: "800" },
  listRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingVertical: 5 },
  listRowTitle: { color: colors.text, fontSize: 13, fontWeight: "700", flexShrink: 1 },
  listRowValue: { color: colors.textMuted, fontSize: 12, fontWeight: "700" },
  body: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  hint: { color: colors.textMuted, fontSize: 12, lineHeight: 16, marginTop: 10 },
  verified: { color: colors.success, fontSize: 12, letterSpacing: 1, fontWeight: "900" },
  unverified: { color: colors.warning, fontSize: 12, letterSpacing: 1, fontWeight: "900" },
  statusLabel: { color: colors.accent, fontSize: 12, letterSpacing: 1, fontWeight: "900" },
  search: { minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, color: colors.text, backgroundColor: colors.inputBackground, marginBottom: 11 },
  pager: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, marginTop: 4 },
  pagerButton: { minHeight: 40, paddingHorizontal: 12 },
  pagerLabel: { color: colors.textMuted, fontSize: 12, letterSpacing: 1, fontWeight: "900" },
  reviewActions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  reviewButton: { minHeight: 42, paddingHorizontal: 12, flexGrow: 1 },
  field: { gap: 6 },
  fieldLabel: { color: colors.textMuted, fontSize: 12, letterSpacing: 1, fontWeight: "800" },
  input: { minHeight: 44, borderRadius: 11, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 11, color: colors.text, backgroundColor: colors.inputBackground },
  multiline: { minHeight: 100, textAlignVertical: "top", paddingVertical: 10 },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17, marginBottom: 8 },
  success: { color: colors.success, fontSize: 12, lineHeight: 17 },
});
