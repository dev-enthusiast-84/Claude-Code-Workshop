"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

/** User's theme choice. "system" follows the OS `prefers-color-scheme`. */
export type ThemePreference = "light" | "dark" | "system";
type Resolved = "light" | "dark";

const STORAGE_KEY = "nutritrack-theme";

interface ThemeContextValue {
  /** The user's selected preference. */
  preference: ThemePreference;
  /** The concrete theme currently applied (system resolved to light/dark). */
  resolved: Resolved;
  setPreference: (preference: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function systemResolved(): Resolved {
  return typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyClass(resolved: Resolved) {
  const el = document.documentElement;
  el.classList.remove("light", "dark");
  el.classList.add(resolved);
}

/**
 * Applies the active theme to <html> and persists the preference per-device
 * (localStorage). A blocking inline script in the document head sets the
 * initial class before paint to avoid a flash — see `ThemeScript`.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  // Default to the oat (light) theme — it's the brand's primary surface. Dark
  // and "system" are opt-in via Settings.
  const [preference, setPref] = useState<ThemePreference>("light");
  const [resolved, setResolved] = useState<Resolved>("light");

  // Hydrate the stored preference once on mount.
  useEffect(() => {
    const stored = (typeof window !== "undefined"
      ? (localStorage.getItem(STORAGE_KEY) as ThemePreference | null)
      : null) ?? "light";
    setPref(stored);
  }, []);

  // Resolve + apply whenever the preference changes; track the OS in "system".
  useEffect(() => {
    const next = preference === "system" ? systemResolved() : preference;
    setResolved(next);
    applyClass(next);

    if (preference !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const r = mq.matches ? "dark" : "light";
      setResolved(r);
      applyClass(r);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [preference]);

  const setPreference = useCallback((next: ThemePreference) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage failures (private mode, etc.).
    }
    setPref(next);
  }, []);

  return (
    <ThemeContext.Provider value={{ preference, resolved, setPreference }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within a ThemeProvider");
  return ctx;
}

/**
 * Blocking script that sets the initial theme class before first paint, so the
 * page never flashes the wrong theme. Rendered in <head> from the root layout.
 */
export function ThemeScript({ nonce }: { nonce?: string }) {
  const js = `(function(){try{var p=localStorage.getItem('${STORAGE_KEY}')||'light';var d=p==='dark'||(p==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var el=document.documentElement;el.classList.remove('light','dark');el.classList.add(d?'dark':'light');}catch(e){}})();`;
  // The nonce comes from the per-request CSP set in middleware.ts; without it
  // the strict CSP would block this inline script.
  return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: js }} />;
}
