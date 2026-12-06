import { ActivityIndicator, Pressable, StyleSheet, Text, ViewStyle } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { radius, ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";

type Props = {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "quiet";
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

export function ActionButton({
  title,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  style,
}: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const reduceMotion = useReducedMotion();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === "primary" && styles.primary,
        variant === "secondary" && styles.secondary,
        variant === "quiet" && styles.quiet,
        (disabled || loading) && styles.disabled,
        pressed && !reduceMotion && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === "primary" ? colors.textOnAccent : colors.accent} />
      ) : (
        <Text style={[styles.text, variant !== "primary" && styles.secondaryText]}>{title}</Text>
      )}
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  button: {
    minHeight: 54,
    borderRadius: radius.medium,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  primary: { backgroundColor: colors.accent, borderColor: colors.accent },
  secondary: { backgroundColor: colors.surfaceOverlay, borderColor: colors.border },
  quiet: { backgroundColor: "transparent", borderColor: "transparent" },
  text: { color: colors.textOnAccent, fontSize: 15, fontWeight: "800", letterSpacing: 0.4, textAlign:'center' },
  secondaryText: { color: colors.text, fontWeight: "700" },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
});
