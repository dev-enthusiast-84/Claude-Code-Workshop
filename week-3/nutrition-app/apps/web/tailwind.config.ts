import type { Config } from "tailwindcss";

/**
 * Design tokens for NutriTrack (Clouducate brand).
 *
 * Colors are exposed as semantic names backed by CSS variables (see
 * globals.css) so the dark theme stays cohesive and a light theme can be
 * layered in by re-declaring the same variables. The `<alpha-value>`
 * placeholder lets Tailwind's opacity modifiers (e.g. `bg-surface/80`) work
 * with the channel-only variables.
 */
function rgbVar(name: string) {
  return `rgb(var(${name}) / <alpha-value>)`;
}

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Backgrounds, surfaces and borders.
        canvas: rgbVar("--c-canvas"),
        surface: rgbVar("--c-surface"),
        "surface-2": rgbVar("--c-surface-2"),
        "surface-hover": rgbVar("--c-surface-hover"),
        border: rgbVar("--c-border"),
        "border-strong": rgbVar("--c-border-strong"),
        // Foreground text.
        foreground: rgbVar("--c-fg"),
        muted: rgbVar("--c-fg-muted"),
        subtle: rgbVar("--c-fg-subtle"),
        // Brand / accent (NutriTrack green — single primary).
        brand: {
          DEFAULT: rgbVar("--c-brand"),
          fg: rgbVar("--c-brand-fg"),
          muted: rgbVar("--c-brand-muted"),
        },
        // Semantic status colors.
        success: rgbVar("--c-success"),
        "success-fg": rgbVar("--c-success-fg"),
        warning: rgbVar("--c-warning"),
        "warning-fg": rgbVar("--c-warning-fg"),
        "warning-bg": rgbVar("--c-warning-bg"),
        danger: rgbVar("--c-danger"),
        "danger-fg": rgbVar("--c-danger-fg"),
        "danger-muted": rgbVar("--c-danger-muted"),
        info: rgbVar("--c-info"),
        ring: rgbVar("--c-ring"),
        // Macro accents (protein / carbs / fat).
        protein: rgbVar("--c-protein"),
        carbs: rgbVar("--c-carbs"),
        fat: rgbVar("--c-fat"),
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: [
          "var(--font-display)",
          "var(--font-sans)",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "0.875rem" }],
      },
      borderRadius: {
        lg: "0.625rem",
        xl: "0.875rem",
        "2xl": "1.125rem",
        "3xl": "1.5rem",
      },
      boxShadow: {
        // Soft, green-charcoal-tinted elevation tuned for the light oat canvas
        // (near-black shadows read muddy on a warm light surface).
        card: "0 1px 2px 0 rgb(23 39 30 / 0.04), 0 2px 6px -1px rgb(23 39 30 / 0.07)",
        elevated:
          "0 12px 32px -12px rgb(23 39 30 / 0.16), 0 4px 12px -6px rgb(23 39 30 / 0.10)",
        "glow-brand": "0 0 0 1px rgb(var(--c-brand) / 0.25), 0 8px 24px -8px rgb(var(--c-brand) / 0.30)",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "fade-in-up": {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "scale(0.97)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        "toast-in": {
          from: { opacity: "0", transform: "translateY(12px) scale(0.96)" },
          to: { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.2s ease-out",
        "fade-in-up": "fade-in-up 0.25s ease-out",
        "scale-in": "scale-in 0.15s ease-out",
        "toast-in": "toast-in 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
