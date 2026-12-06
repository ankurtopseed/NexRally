import { Tabs } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemeColors, useThemedStyles } from "@/lib/theme";
import { useAuth } from "@/lib/auth";
import { canManageOrganisations, canMatchDesk } from "@/lib/workspaces";

export default function TabLayout() {
  const styles = useThemedStyles(createStyles);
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
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.items}>
            {state.routes.map((route, index) => {
              if (!allowed.has(route.name)) return null;
              const selected = state.index === index;
              const label = descriptors[route.key].options.title ?? route.name;
              return (
                <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected }}
                  onPress={() => {
                    const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                    if (!selected && !event.defaultPrevented) navigateToTab(route.key);
                  }}
                  style={[styles.item, selected && styles.selected]}>
                  <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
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
  bar: { backgroundColor: colors.backgroundAlt, borderTopColor: colors.border, borderTopWidth: 1, paddingTop: 8 },
  items: { paddingHorizontal: 10, gap: 5, alignItems: "center" },
  item: { paddingHorizontal: 14, paddingVertical: 11, borderRadius: 10 },
  selected: { backgroundColor: colors.surfaceRaised },
  label: { color: colors.textMuted, fontSize: 11, fontWeight: "700" },
  selectedLabel: { color: colors.accent },
});
