import { StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { ThemeColors, useThemedStyles } from "@/lib/theme";

export function Brand({ compact = false }: { compact?: boolean }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.row}>
      <Image source={require('../assets/images/ttcl-logo-circle.png')} style={styles.mark} contentFit="contain" accessibilityLabel="TTCL logo" />
      <View>
        <Text style={[styles.name, compact && styles.compact]}>TTCL</Text>
        <Text style={styles.caption}>TABLE TENNIS CORPORATE LEAGUE</Text>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  mark: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.brandMark,
  },
  name: { color: colors.text, fontSize: 21, fontWeight: "900", letterSpacing: 2 },
  compact: { fontSize: 18 },
  caption: { color: colors.textMuted, fontSize: 7, letterSpacing: 1.15, marginTop: 1 },
});
