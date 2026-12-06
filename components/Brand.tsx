import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { ThemeColors, useThemedStyles } from "@/lib/theme";

export function Brand({ compact = false }: { compact?: boolean }) {
  const styles = useThemedStyles(createStyles);
  const { width } = useWindowDimensions();
  return (
    <View style={styles.row}>
      <Image source={require('../assets/images/ttcl-logo-circle.png')} style={[styles.mark, width < 380 && {width:44,height:44}]} contentFit="contain" accessibilityLabel="TTCL logo" />
      <View>
        <Text style={[styles.name, compact && styles.compact]}>TTCL</Text>
        <Text style={styles.caption}>{width < 380 && compact ? 'TABLE TENNIS LEAGUE' : 'TABLE TENNIS CORPORATE LEAGUE'}</Text>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  mark: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.brandMark,
  },
  name: { color: colors.text, fontSize: 21, fontWeight: "900", letterSpacing: 2 },
  compact: { fontSize: 23 },
  caption: { color: colors.textMuted, fontSize: 8, letterSpacing: 0.7, marginTop: 2 },
});
