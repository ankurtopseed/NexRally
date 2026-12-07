import { Href, router, usePathname } from "expo-router";
import { Menu, UserRound, X } from "lucide-react-native";
import { ResilientImage } from "@/components/ResilientImage";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Brand } from "@/components/Brand";
import { ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";
import { useAuth } from "@/lib/auth";
import { canManageOrganisations, canMatchDesk, isAdmin } from "@/lib/workspaces";

export function AppHeader({ name }: { name?: string }) {
  const { colors } = useTheme();
  const { status, player } = useAuth();
  const [open, setOpen] = useState(false);
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const styles = useThemedStyles(createStyles);
  const signedIn = status === 'signedIn';
  const displayName = name || player?.first_name;
  const initial = displayName?.trim().charAt(0).toUpperCase() || "P";
  const links: {title: string; href: Href}[] = [
    ...(!signedIn ? [{title:'Home', href:'/(tabs)/home' as Href}, {title:'About', href:'/(tabs)/about' as Href}] : []),
    {title:'Events', href:'/(tabs)/tournaments'}, {title:'Announcements', href:'/(tabs)/announcements'}, {title:'Rankings', href:'/(tabs)/rankings'}, {title:'Gallery', href:'/(tabs)/gallery'},
    ...(signedIn && isAdmin(player) ? [{title:'Dashboard',href:'/(tabs)/dashboard' as Href}] : []),
    ...(signedIn && canManageOrganisations(player) ? [{title:'Organisations',href:'/(tabs)/manage-organisations' as Href}] : signedIn ? [{title:'Join organisation',href:'/(tabs)/organisations' as Href}] : []),
    ...(signedIn && canMatchDesk(player) ? [{title:'Match desk',href:'/(tabs)/match-desk' as Href}] : []),
    ...(signedIn ? [{title:'Mini tournaments',href:'/(tabs)/mini-tournaments' as Href}] : []),
    ...(signedIn && ['volunteer','super_admin'].includes(player?.role ?? '') ? [{title:'Volunteer check-in',href:'/(tabs)/volunteer' as Href}] : []),
    {title:signedIn ? 'Profile' : 'Sign in',href:signedIn ? '/(tabs)/profile' : '/sign-in'},
  ];
  return (
    <View style={styles.row}>
      <Brand compact />
      {width >= 960 && <View style={styles.desktopLinks}>{links.slice(0,5).map(link => <Pressable key={link.title} accessibilityRole="link" onPress={() => router.push(link.href)} style={styles.desktopLink}><Text style={[styles.desktopLabel, pathname===String(link.href).replace('/(tabs)','') && {color:colors.accent}]}>{link.title}</Text></Pressable>)}</View>}
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open navigation menu"
          accessibilityState={{ expanded: open }}
          style={styles.menuButton}
          onPress={() => setOpen(true)}
          hitSlop={6}
        >
          <Menu size={24} color={colors.text} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Profile" style={styles.avatar} onPress={() => router.push("/(tabs)/profile")}>
          <ResilientImage uri={player?.profile_photo_url} style={styles.photo} contentFit="cover" fallback={displayName ? <Text style={styles.initial}>{initial}</Text> : <UserRound size={18} color={colors.accent} />} />
        </Pressable>
      </View>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Dismiss navigation" />
        <View style={styles.drawer} accessibilityViewIsModal>
          <View style={styles.drawerHeader}><Brand /><Pressable accessibilityRole="button" accessibilityLabel="Close navigation" onPress={() => setOpen(false)} style={styles.menuButton}><X size={24} color={colors.text} /></Pressable></View>
          <ScrollView>{links.map(link => <Pressable key={link.title} accessibilityRole="button" style={styles.link} onPress={() => { setOpen(false); router.push(link.href); }}><Text style={styles.linkText}>{link.title}</Text></Pressable>)}</ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 24, gap: 6, paddingVertical: 12, borderBottomWidth:1,borderColor:colors.border },
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  menuButton: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  avatar: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center", overflow:'hidden' },
  photo:{width:'100%',height:'100%'},
  initial: { color: colors.accentBright, fontSize: 14, fontWeight: "800" },
  backdrop:{flex:1,backgroundColor:'#0009'},
  drawer:{position:'absolute',top:0,right:0,bottom:0,width:'85%',maxWidth:400,backgroundColor:colors.backgroundAlt,padding:20,paddingTop:56},
  drawerHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:20},
  link:{paddingVertical:15,borderBottomWidth:1,borderColor:colors.border},
  linkText:{fontSize:16,color:colors.text,fontWeight:'700'},
  desktopLinks:{flexDirection:'row',alignItems:'center',justifyContent:'center',flex:1,gap:16},
  desktopLink:{paddingVertical:12},desktopLabel:{fontSize:14,color:colors.textMuted,fontWeight:'600'},
});
