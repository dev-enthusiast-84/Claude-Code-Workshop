# 2026-06-20 — Clouducate "oat" rebrand (custom workshop brand)

Applied a customized **Clouducate** visual identity to both apps (web + mobile). The base
Clouducate brand is Sky Blue / Deep Navy / Red on a navy-or-white canvas; this workshop variant
overrides the canvas to a warm **oat** tone. Captured as the `custom-claude-workshop-brand`
slash command (the original `clouducate-brand` command is left untouched).

## Palette

Default theme is now a **light, oat-canvas** theme; a deep-navy dark theme remains available.

| Role            | Oat (default light)        | Dark mode            |
|-----------------|----------------------------|----------------------|
| Canvas          | Oat `#ECE5D6`              | Deep navy `#090D29`  |
| Cards/surfaces  | White `#FFFFFF` + warm tints (`#F5F0E6`, `#EAE3D5`) | navy surfaces |
| Text/headings   | Deep Navy `#1A237E`        | cool off-white       |
| Accent/icons/links | Sky Blue (`#2196C8` on light, `#4FC3F7` on dark) | Sky Blue |
| **CTAs / primary buttons** | **Red `#E53935`** + white text | Red `#E53935` |
| Macros          | protein=sky, carbs=amber `#F5B544`, fat=red `#E53935` | same |
| Status          | success `#43A047`, warning `#F5B544`, danger `#E53935` | green/amber/red |

Neutrals are kept **warm** so surfaces stay in sync with the oat canvas (no cool blue-greys on
light). **Red is reserved for CTAs/links/highlights** — secondary/ghost buttons stay neutral so
red is never diluted.

## Typography

- Headings → **Montserrat** (bold/semibold)
- Body → **Open Sans**
- Web: loaded via `next/font/google` in `apps/web/src/app/layout.tsx`.
- Mobile: loaded via `@expo-google-fonts/montserrat` + `@expo-google-fonts/open-sans` and
  `useFonts` in `apps/mobile/app/_layout.tsx`; exposed as `font-heading` / `font-sans` Tailwind
  families (added `expo-font` config plugin).

## Touchpoints

- **Web:** `apps/web/src/app/globals.css` (CSS-var tokens, default switched to `.light` = oat),
  `layout.tsx` (fonts + `themeColor` + `light` class), `tailwind.config.ts` (token comments),
  `components/ui/Button.tsx` (primary → solid red CTA).
- **Mobile:** `apps/mobile/tailwind.config.js` (oat colors + `fontFamily`), `src/components/ui/
  tokens.ts` (raw oat colors + macro colors), `app/_layout.tsx` (font loading, dark status bar,
  Montserrat wordmark), `app.json` (splash/icon bg → oat, `expo-font` plugin),
  `src/components/ui/Button.tsx` (primary → solid red CTA).

Both apps typecheck clean. Product name **NutriTrack** is unchanged — only the visual brand system
was applied.
