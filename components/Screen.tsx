import { PropsWithChildren, type ComponentRef, type Ref } from "react";
import { Pressable, ScrollView, StyleProp, StyleSheet, View, ViewStyle, useWindowDimensions } from "react-native";
import { Moon, Sun } from "lucide-react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";

type Props = PropsWithChildren<{
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
}>;

export function Screen({ children, scroll = false, contentStyle, scrollRef }: Props) {
  const styles = useThemedStyles(createStyles);
  const { colors, scheme, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const responsive = { paddingHorizontal: width < 380 ? 14 : width < 768 ? 20 : 32 };
  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      {scroll ? (
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.content, contentStyle, responsive, styles.scrollClearance]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, contentStyle, responsive]}>{children}</View>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel={scheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onPress={toggleTheme} style={[styles.themeToggle, {bottom:Math.max(12,insets.bottom)}]}>
        <Sun size={16} color={scheme === 'light' ? colors.warning : colors.textMuted} /><Moon size={16} color={scheme === 'dark' ? colors.accent : colors.textMuted} />
      </Pressable>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: 22, paddingBottom: 28 },
  scrollClearance:{paddingBottom:65},
  themeToggle:{position:'absolute',right:14,bottom:12,flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',minHeight:44,paddingHorizontal:10,borderRadius:22,borderWidth:1,borderColor:colors.border,backgroundColor:colors.backgroundAlt,elevation:4},
});
