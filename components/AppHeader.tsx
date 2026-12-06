import { router } from "expo-router";
import { Moon, Sun, UserRound } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Brand } from "@/components/Brand";
import { ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";

export function AppHeader({ name }: { name?: string }) {
  const { colors, scheme, toggleTheme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const initial = name?.trim().charAt(0).toUpperCase() || "P";
  return (
    <View style={styles.row}>
      <Brand compact />
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={scheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          accessibilityState={{ selected: scheme === "dark" }}
          style={styles.themeToggle}
          onPress={toggleTheme}
          hitSlop={6}
        >
          {scheme === "dark" ? <Sun size={17} color={colors.warning} /> : <Moon size={17} color={colors.accent} />}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Profile" style={styles.avatar} onPress={() => router.push("/(tabs)/profile")}>
          {name ? <Text style={styles.initial}>{initial}</Text> : <UserRound size={18} color={colors.accent} />}
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 22 },
  actions: { flexDirection: "row", alignItems: "center", gap: 14 },
  themeToggle: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  avatar: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center" },
  initial: { color: colors.accentBright, fontSize: 14, fontWeight: "800" },
});
