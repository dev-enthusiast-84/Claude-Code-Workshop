import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  themeColorsFor,
  type ResolvedTheme,
  type ThemeColors,
  type ThemePreference,
} from "./themes";

/**
 * Theme store + provider.
 *
 * Persists the user's preference ("light" | "dark" | "system") in
 * AsyncStorage — theme is not sensitive, so it doesn't belong in the encrypted
 * keystore (expo-secure-store) — with an in-memory mirror so the first render is
 * immediate. The DEFAULT is "light" (the warm "oat" theme); a missing or
 * unreadable preference falls back to it.
 *
 * "system" resolves via React Native's `useColorScheme()` (Appearance), so the
 * resolved theme tracks the OS setting live.
 */

const PREFERENCE_KEY = "theme.preference";

const VALID_PREFERENCES: ReadonlySet<string> = new Set([
  "light",
  "dark",
  "system",
]);

// In-memory mirror so a remount restores the last known preference instantly.
let _preferenceMirror: ThemePreference = "light";

interface ThemeContextValue {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  colors: ThemeColors;
  setPreference: (next: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme(); // "light" | "dark" | null
  const [preference, setPreferenceState] =
    useState<ThemePreference>(_preferenceMirror);

  // Restore the persisted preference once on mount.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(PREFERENCE_KEY);
        if (active && stored && VALID_PREFERENCES.has(stored)) {
          _preferenceMirror = stored as ThemePreference;
          setPreferenceState(_preferenceMirror);
        }
      } catch {
        // Keep the default ("light") on any read failure.
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    _preferenceMirror = next;
    setPreferenceState(next);
    void AsyncStorage.setItem(PREFERENCE_KEY, next).catch(() => {
      // Non-fatal: the in-memory mirror keeps the choice for this session.
    });
  }, []);

  const resolved: ResolvedTheme = useMemo(() => {
    if (preference === "system") {
      return systemScheme === "dark" ? "dark" : "light";
    }
    return preference;
  }, [preference, systemScheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      resolved,
      colors: themeColorsFor(resolved),
      setPreference,
    }),
    [preference, resolved, setPreference]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

/** A no-op light context used as the safe fallback outside a provider. */
const FALLBACK_THEME: ThemeContextValue = {
  preference: "light",
  resolved: "light",
  colors: themeColorsFor("light"),
  setPreference: () => {},
};

/**
 * Access the theme preference + resolved theme and a setter. Outside a provider
 * it falls back to the default light ("oat") context so nothing breaks (the
 * default is the safe fallback by design).
 */
export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext) ?? FALLBACK_THEME;
}

/**
 * The active plain-hex palette, for inline-style consumers (placeholder text,
 * selection color, chart/ring fills). Outside a provider it falls back to the
 * light ("oat") palette so nothing breaks.
 */
export function useThemeColors(): ThemeColors {
  const ctx = useContext(ThemeContext);
  return ctx ? ctx.colors : themeColorsFor("light");
}
