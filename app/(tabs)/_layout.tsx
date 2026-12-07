import { Tabs } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Home, CalendarDays, Trophy, UserRound, LayoutDashboard, ListChecks, Swords } from 'lucide-react-native';
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";
import { useAuth } from "@/lib/auth";
import { canManageOrganisations, canMatchDesk } from "@/lib/workspaces";

export default function TabLayout() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { status, player } = useAuth();
  // Mirrors the web SiteLayout nav: Home/About only for signed-out visitors,
  // Organisations for organisation admins, Join organisation for other signed-in
  // users, Volunteer check-in for volunteers/super admins and announcement
  // administration for super admins.
  const signedIn = status === "signedIn";
  const showPublicPages = status === "signedOut" || status === "error";
  const isOrganisationAdmin = signedIn && canManageOrganisations(player);
  const canVolunteer = signedIn && (player?.role === "volunteer" || player?.role === "super_admin");
  const isAdmin = signedIn && (player?.role === "admin" || player?.role === "super_admin");
  // Keep four quick destinations; the header drawer exposes the complete role-aware menu.
  const allowed = new Set(["tournaments", "rankings", "profile", ...(showPublicPages ? ["home"] : isAdmin ? ["dashboard"] : signedIn && canMatchDesk(player) ? ["match-desk"] : ["mini-tournaments"])]);
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={({ state, descriptors, emitter, navigateToTab }) => (
        <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
          <View style={styles.items}>
            {state.routes.map((route, index) => {
              if (!allowed.has(route.name)) return null;
              const selected = state.index === index;
              const label = descriptors[route.key].options.title ?? route.name;
              const Icon = ({home:Home,tournaments:CalendarDays,rankings:Trophy,profile:UserRound,dashboard:LayoutDashboard,'match-desk':ListChecks,'mini-tournaments':Swords} as Record<string,typeof Home>)[route.name] ?? Home;
              return (
                <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected }}
                  onPress={() => {
                    const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                    if (!selected && !event.defaultPrevented) navigateToTab(route.key);
                  }}
                  style={styles.item}>
                  <View style={[styles.iconPill, selected && styles.selected]}><Icon size={21} strokeWidth={selected ? 2.4 : 1.8} color={selected ? colors.accent : colors.textMuted} /></View>
                  <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    >
      <Tabs.Screen name="home" options={{ title: "Home", href: showPublicPages ? undefined : null }} />
      <Tabs.Screen name="about" options={{ title: "About", href: showPublicPages ? undefined : null }} />
      <Tabs.Screen name="tournaments" options={{ title: "Events" }} />
      <Tabs.Screen name="announcements" options={{ title: "Announcements" }} />
      <Tabs.Screen name="rankings" options={{ title: "Rankings" }} />
      <Tabs.Screen name="gallery" options={{ title: "Gallery" }} />
      <Tabs.Screen name="dashboard" options={{ title: "Dashboard", href: isAdmin ? undefined : null }} />
      <Tabs.Screen name="manage-organisations" options={{ title: "Organisations", href: isOrganisationAdmin ? undefined : null }} />
      <Tabs.Screen name="organisations" options={{ title: "Join organisation", href: signedIn && !isOrganisationAdmin ? undefined : null }} />
      <Tabs.Screen name="volunteer" options={{ title: "Volunteer check-in", href: canVolunteer ? undefined : null }} />
      <Tabs.Screen name="match-desk" options={{ title: "Match desk", href: signedIn && canMatchDesk(player) ? undefined : null }} />
      <Tabs.Screen name="mini-tournaments" options={{ title: "Mini tournaments", href: signedIn ? undefined : null }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  bar: { backgroundColor: colors.backgroundAlt, borderTopColor: colors.border, borderTopWidth: 1, paddingTop: 5 },
  items: { width:'100%', maxWidth:720, alignSelf:'center', flexDirection:'row', paddingHorizontal: 10, gap: 5, alignItems: "center" },
  item: { flex:1, minHeight:52, alignItems:'center',justifyContent:'center',gap:3, paddingHorizontal: 3, paddingVertical: 3 },
  iconPill:{minWidth:48,height:30,borderRadius:16,alignItems:'center',justifyContent:'center'},
  selected: { backgroundColor: colors.accentSoft },
  label: { color: colors.textMuted, fontSize: 12, fontWeight: "600", textAlign:'center' },
  selectedLabel: { color: colors.accent },
});
