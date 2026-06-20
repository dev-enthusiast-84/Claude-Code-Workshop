import { vars } from "nativewind";

/**
 * Theme channel definitions.
 *
 * Each theme supplies the `--c-*` color channels referenced by
 * `tailwind.config.js` (as `rgb(var(--c-...) / <alpha>)`), so every
 * className-based color swaps automatically when the active `vars()` block is
 * applied at the app root.
 *
 * LIGHT is the warm "oat" palette and is the DEFAULT / safe fallback. DARK is a
 * coherent deep green-charcoal variant mirroring the web app's dark theme.
 *
 * Channel values are space-separated "R G B" strings (the form NativeWind/CSS
 * variables expect inside `rgb(var(--c) / alpha)`).
 */

/** A plain-hex palette mirroring `tokens.ts`, for inline-style consumers. */
export interface ThemeColors {
  brand: string;
  brandDark: string;
  brandOn: string;
  canvas: string;
  surface: string;
  surfaceSubtle: string;
  line: string;
  lineStrong: string;
  content: string;
  contentSecondary: string;
  contentMuted: string;
  success: string;
  warning: string;
  danger: string;
  /** Macro chart accents (protein / carbs / fat). */
  protein: string;
  carbs: string;
  fat: string;
}

// --- LIGHT ("oat") -----------------------------------------------------------

export const lightVars = vars({
  "--c-brand": "21 102 60", // #15663C
  "--c-brand-dark": "14 74 43", // #0E4A2B
  "--c-brand-light": "27 127 70", // #1B7F46
  "--c-brand-soft": "228 240 233", // #E4F0E9
  "--c-brand-softer": "216 233 223", // #D8E9DF
  "--c-brand-ink": "14 74 43", // #0E4A2B
  "--c-brand-on": "255 255 255", // #FFFFFF
  "--c-brand-muted": "63 82 71", // #3F5247

  "--c-canvas": "244 242 236", // #F4F2EC
  "--c-surface": "255 255 255", // #FFFFFF
  "--c-surface-subtle": "239 237 228", // #EFEDE4
  "--c-surface-sunken": "232 229 218", // #E8E5DA
  "--c-surface-raised": "255 255 255", // #FFFFFF

  "--c-line": "226 222 211", // #E2DED3
  "--c-line-subtle": "239 237 228", // #EFEDE4
  "--c-line-strong": "203 197 181", // #CBC5B5

  "--c-content": "23 39 30", // #17271E
  "--c-content-secondary": "63 82 71", // #3F5247
  "--c-content-muted": "94 111 100", // #5E6F64
  "--c-content-faint": "94 111 100", // #5E6F64
  "--c-content-inverse": "255 255 255", // #FFFFFF

  "--c-success": "27 127 70", // #1B7F46
  "--c-success-soft": "228 240 233", // #E4F0E9
  "--c-success-ink": "14 93 49", // #0E5D31
  "--c-warning": "138 90 0", // #8A5A00
  "--c-warning-soft": "243 201 105", // #F3C969
  "--c-warning-ink": "110 72 0", // #6E4800
  "--c-danger": "179 38 30", // #B3261E
  "--c-danger-soft": "251 231 229", // #FBE7E5
  "--c-danger-ink": "140 27 21", // #8C1B15

  "--c-accent-amber": "138 90 0", // #8A5A00
  "--c-accent-amber-soft": "243 201 105", // #F3C969
});

export const lightColors: ThemeColors = {
  brand: "#15663C",
  brandDark: "#0E4A2B",
  brandOn: "#FFFFFF",
  canvas: "#F4F2EC",
  surface: "#FFFFFF",
  surfaceSubtle: "#EFEDE4",
  line: "#E2DED3",
  lineStrong: "#CBC5B5",
  content: "#17271E",
  contentSecondary: "#3F5247",
  contentMuted: "#5E6F64",
  success: "#1B7F46",
  warning: "#8A5A00",
  danger: "#B3261E",
  protein: "#15663C",
  carbs: "#8A5A00",
  fat: "#B3261E",
};

// --- DARK (deep green-charcoal — mirrors the web dark theme) ------------------

export const darkVars = vars({
  "--c-brand": "63 176 107", // #3FB06B — brighter brand green, AAA on dark
  "--c-brand-dark": "124 213 159", // #7CD59F — pressed/ink on dark
  "--c-brand-light": "70 188 117", // #46BC75
  "--c-brand-soft": "22 48 34", // #163022 — tinted bg
  "--c-brand-softer": "27 56 40", // #1B3828
  "--c-brand-ink": "124 213 159", // #7CD59F — brand-colored text on dark
  "--c-brand-on": "8 18 13", // near-black ink on a bright-green fill
  "--c-brand-muted": "178 197 186", // #B2C5BA

  "--c-canvas": "13 23 18", // #0D1712 — deep green-charcoal
  "--c-surface": "20 33 26", // #14211A
  "--c-surface-subtle": "27 43 34", // #1B2B22
  "--c-surface-sunken": "36 56 45", // #24382D
  "--c-surface-raised": "27 43 34", // #1B2B22

  "--c-line": "45 66 53", // #2D4235
  "--c-line-subtle": "36 56 45", // #24382D
  "--c-line-strong": "67 94 78", // #435E4E

  "--c-content": "233 240 235", // #E9F0EB — AAA on canvas
  "--c-content-secondary": "178 197 186", // #B2C5BA
  "--c-content-muted": "138 159 147", // #8A9F93
  "--c-content-faint": "138 159 147", // #8A9F93
  "--c-content-inverse": "13 23 18", // text on light/brand fills

  "--c-success": "70 188 117", // #46BC75
  "--c-success-soft": "22 48 34", // #163022
  "--c-success-ink": "124 213 159", // #7CD59F
  "--c-warning": "243 201 105", // #F3C969
  "--c-warning-soft": "92 64 12", // #5C400C — tinted amber bg
  "--c-warning-ink": "247 213 142", // #F7D58E
  "--c-danger": "233 110 103", // #E96E67
  "--c-danger-soft": "56 24 22", // #381816
  "--c-danger-ink": "245 150 144", // #F59690

  "--c-accent-amber": "243 201 105", // #F3C969
  "--c-accent-amber-soft": "92 64 12", // #5C400C
});

export const darkColors: ThemeColors = {
  brand: "#3FB06B",
  brandDark: "#7CD59F",
  brandOn: "#08120D",
  canvas: "#0D1712",
  surface: "#14211A",
  surfaceSubtle: "#1B2B22",
  line: "#2D4235",
  lineStrong: "#435E4E",
  content: "#E9F0EB",
  contentSecondary: "#B2C5BA",
  contentMuted: "#8A9F93",
  success: "#46BC75",
  warning: "#F3C969",
  danger: "#E96E67",
  protein: "#3FB06B",
  carbs: "#F3C969",
  fat: "#E96E67",
};

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

/** The active CSS-variable block for a resolved theme. */
export const themeVarsFor = (resolved: ResolvedTheme) =>
  resolved === "dark" ? darkVars : lightVars;

/** The active plain-hex palette for a resolved theme. */
export const themeColorsFor = (resolved: ResolvedTheme): ThemeColors =>
  resolved === "dark" ? darkColors : lightColors;
