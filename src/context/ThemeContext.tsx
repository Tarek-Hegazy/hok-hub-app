import React, { createContext, useEffect, useRef, useState, useContext, ReactNode } from "react";
import { Platform, useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as NavigationBar from "expo-navigation-bar";
import * as SystemUI from "expo-system-ui";

import { darkColors, lightColors, ThemeColors } from "../theme/theme";

export type ThemeModePreference = "light" | "dark" | "system";
type ResolvedThemeMode = "light" | "dark";

interface ThemeContextType {
  theme: ThemeColors;
  mode: ResolvedThemeMode;
  preference: ThemeModePreference;
  setThemeMode: (mode: ThemeModePreference) => void;
  toggleTheme: () => void;
}

const THEME_PREFERENCE_KEY = "app-theme-mode";
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const systemMode = useColorScheme();
  // Dark is the app default. "system" and "light" are opt-ins from settings.
  const [preference, setPreference] = useState<ThemeModePreference>("dark");
  const [preferenceLoaded, setPreferenceLoaded] = useState(false);
  const preferenceChangedByUser = useRef(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_PREFERENCE_KEY)
      .then((stored) => {
        if (!active) return;
        if (
          !preferenceChangedByUser.current &&
          (stored === "light" || stored === "dark" || stored === "system")
        ) {
          setPreference(stored);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setPreferenceLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (preferenceLoaded) {
      AsyncStorage.setItem(THEME_PREFERENCE_KEY, preference).catch(() => undefined);
    }
  }, [preference, preferenceLoaded]);

  const setThemeMode = (nextMode: ThemeModePreference) => {
    preferenceChangedByUser.current = true;
    setPreference(nextMode);
  };
  const toggleTheme = () => {
    preferenceChangedByUser.current = true;
    setPreference((current) => {
      const resolved = current === "system" ? (systemMode ?? "light") : current;
      return resolved === "light" ? "dark" : "light";
    });
  };

  const mode: ResolvedThemeMode = preference === "system" ? (systemMode ?? "dark") : preference;
  const theme = mode === "light" ? lightColors : darkColors;

  // شريط النافيجيشن والستاتوس بيتبعوا الثيم: بيج في اللايت وغامق في الدارك.
  // edge-to-edge بيسيب الشريط شفاف، فالمهم إن خلفية الجذر تبقى لون الثيم
  // (SystemUI) وإن أيقونات الشريط تتقلب (NavigationBar.setButtonStyle).
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(theme.background).catch(() => undefined);
    if (Platform.OS !== "android") return;
    void NavigationBar.setButtonStyleAsync(mode === "light" ? "dark" : "light").catch(
      () => undefined,
    );
  }, [theme.background, mode]);
  const value = { theme, mode, preference, setThemeMode, toggleTheme };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }

  return context;
};
