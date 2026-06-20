/**
 * Build an `rgb(var(--c-...) / <alpha>)` reference. Color channels are supplied
 * at runtime via `vars()` (see `src/theme/themes.ts`), so every className-based
 * color swaps automatically when the active theme changes. The DEFAULT channels
 * declared here are the LIGHT ("oat") theme, which is the safe fallback.
 */
const rgbVar = (name) => `rgb(var(${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // --- Nutrition green system (theme-driven via CSS variables) ---
        // ONE primary brand = green; red is reserved strictly for danger/over-goal.
        // Channel values live in src/theme/themes.ts (lightVars / darkVars).
        brand: {
          DEFAULT: rgbVar("--c-brand"), // PRIMARY green — primary actions + active/selected
          dark: rgbVar("--c-brand-dark"), // brand-fg: green ink/pressed
          light: rgbVar("--c-brand-light"), // brighter green accent
          soft: rgbVar("--c-brand-soft"), // brand-muted: subtle green tint surface
          softer: rgbVar("--c-brand-softer"), // slightly stronger green tint
          ink: rgbVar("--c-brand-ink"), // brand-fg: green ink for text ON surfaces
          on: rgbVar("--c-brand-on"), // text/icon color on a brand fill
          muted: rgbVar("--c-brand-muted"), // muted green-leaning text (= fg-muted)
        },
        // Canvas, then progressively recessed surfaces.
        canvas: rgbVar("--c-canvas"),
        surface: {
          DEFAULT: rgbVar("--c-surface"), // surface (card)
          subtle: rgbVar("--c-surface-subtle"), // surface-2: control track / chips
          sunken: rgbVar("--c-surface-sunken"), // surface-hover: recessed wells
          raised: rgbVar("--c-surface-raised"), // highest elevation
        },
        line: {
          DEFAULT: rgbVar("--c-line"), // border: default hairline
          subtle: rgbVar("--c-line-subtle"), // faint divider (= surface-2)
          strong: rgbVar("--c-line-strong"), // border-strong: emphasized border
        },
        content: {
          DEFAULT: rgbVar("--c-content"), // fg: primary text
          secondary: rgbVar("--c-content-secondary"), // fg-muted: secondary text
          muted: rgbVar("--c-content-muted"), // fg-subtle: muted text / placeholders
          faint: rgbVar("--c-content-faint"), // faintest text
          inverse: rgbVar("--c-content-inverse"), // text on dark/brand fills
        },
        // Semantic status colors.
        success: {
          DEFAULT: rgbVar("--c-success"), // green ("under goal" / good)
          soft: rgbVar("--c-success-soft"),
          ink: rgbVar("--c-success-ink"), // success-fg
        },
        warning: {
          DEFAULT: rgbVar("--c-warning"), // warning (deep amber)
          soft: rgbVar("--c-warning-soft"), // warning-bg
          ink: rgbVar("--c-warning-ink"), // warning-fg
        },
        danger: {
          DEFAULT: rgbVar("--c-danger"), // danger — over-goal ONLY
          soft: rgbVar("--c-danger-soft"), // danger-muted
          ink: rgbVar("--c-danger-ink"), // danger-fg
        },
        accent: {
          amber: rgbVar("--c-accent-amber"), // carbs / warning accent
          amberSoft: rgbVar("--c-accent-amber-soft"),
        },
      },
      fontFamily: {
        // Clouducate typography — Montserrat for headings, Open Sans for body.
        heading: ["Montserrat_700Bold"],
        "heading-semibold": ["Montserrat_600SemiBold"],
        sans: ["OpenSans_400Regular"],
        "sans-medium": ["OpenSans_600SemiBold"],
        "sans-bold": ["OpenSans_700Bold"],
      },
      borderRadius: {
        field: "12px",
        card: "18px",
        pill: "9999px",
        xl2: "26px",
      },
      spacing: {
        gutter: "16px",
      },
      fontSize: {
        // Confident type scale (px) with tighter display leading.
        micro: ["10px", { lineHeight: "14px" }],
        caption: ["12px", { lineHeight: "16px" }],
        body: ["14px", { lineHeight: "20px" }],
        bodyLg: ["16px", { lineHeight: "24px" }],
        title: ["19px", { lineHeight: "25px" }],
        headline: ["24px", { lineHeight: "30px" }],
        display: ["44px", { lineHeight: "46px" }],
        mega: ["56px", { lineHeight: "58px" }],
      },
    },
  },
  plugins: [],
};
