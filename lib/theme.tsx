import * as SecureStore from "expo-secure-store";
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Platform, useColorScheme } from "react-native";

const THEME_KEY = "ttcl-theme";

export type ThemeScheme = "light" | "dark";

export const darkColors = {
  background: "#060D17",
  backgroundAlt: "#0B1726",
  surface: "#102033",
  surfaceRaised: "#142A40",
  surfaceOverlay: "#102033CC",
  accent: "#00BFFF",
  accentBright: "#00D4FF",
  accentSoft: "#00BFFF1A",
  accentFaint: "#00BFFF12",
  accentBorder: "#00BFFF38",
  text: "#FFFFFF",
  textMuted: "#9FB2C7",
  textOnAccent: "#060D17",
  border: "#1E354A",
  success: "#46D8B2",
  warning: "#F5BE68",
  danger: "#FF7777",
  dangerBorder: "#FF777733",
  dangerSoft: "#FF77770A",
  inputBackground: "#0B1726",
  placeholder: "#71869B",
  brandMark: "#0B2437",
};

export type ThemeColors = typeof darkColors;

export const lightColors: ThemeColors = {
  background: "#F2F5F9",
  backgroundAlt: "#E8EEF5",
  surface: "#FFFFFF",
  surfaceRaised: "#E2EBF3",
  surfaceOverlay: "#FFFFFFE6",
  accent: "#0077B6",
  accentBright: "#0096D6",
  accentSoft: "#0077B61F",
  accentFaint: "#0077B614",
  accentBorder: "#0077B640",
  text: "#0B1826",
  textMuted: "#51657A",
  textOnAccent: "#FFFFFF",
  border: "#CFDCE8",
  success: "#0E8F6F",
  warning: "#9A6B10",
  danger: "#C94040",
  dangerBorder: "#C9404033",
  dangerSoft: "#C940400D",
  inputBackground: "#FFFFFF",
  placeholder: "#7A8C9E",
  brandMark: "#D9EEFA",
};

export const radius = {
  small: 12,
  medium: 18,
  large: 26,
};

type ThemeContextValue = {
  scheme: ThemeScheme;
  colors: ThemeColors;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

async function readStoredScheme(): Promise<ThemeScheme | null> {
  try {
    const raw = Platform.OS === "web"
      ? globalThis.localStorage?.getItem(THEME_KEY) ?? null
      : await SecureStore.getItemAsync(THEME_KEY);
    return raw === "light" || raw === "dark" ? raw : null;
  } catch {
    return null;
  }
}

async function writeStoredScheme(scheme: ThemeScheme) {
  try {
    if (Platform.OS === "web") {
      globalThis.localStorage?.setItem(THEME_KEY, scheme);
    } else {
      await SecureStore.setItemAsync(THEME_KEY, scheme);
    }
  } catch {
    // The preference is still applied for this session.
  }
}

export function ThemeProvider({ children }: PropsWithChildren) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<ThemeScheme | null>(null);
  useEffect(() => {
    let active = true;
    void readStoredScheme().then((stored) => {
      if (active && stored) setPreference(stored);
    });
    return () => { active = false; };
  }, []);
  const scheme: ThemeScheme = preference ?? (systemScheme === "light" ? "light" : "dark");
  const toggleTheme = useCallback(() => {
    const next: ThemeScheme = scheme === "dark" ? "light" : "dark";
    setPreference(next);
    void writeStoredScheme(next);
  }, [scheme]);
  const value = useMemo<ThemeContextValue>(() => ({
    scheme,
    colors: scheme === "dark" ? darkColors : lightColors,
    toggleTheme,
  }), [scheme, toggleTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider.");
  return context;
}

export function useThemedStyles<T>(factory: (colors: ThemeColors) => T): T {
  const { colors } = useTheme();
  return useMemo(() => factory(colors), [factory, colors]);
}
