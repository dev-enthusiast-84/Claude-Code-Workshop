/**
 * Raw color tokens for places that can't use NativeWind classNames
 * (e.g. TextInput placeholderTextColor, ActivityIndicator color, selection,
 * inline View background colors for charts/rings).
 * Keep in sync with `tailwind.config.js`.
 */
export const colors = {
  brand: "#15663C", // PRIMARY green
  brandDark: "#0E4A2B", // brand-fg
  brandOn: "#FFFFFF",
  canvas: "#F4F2EC",
  surface: "#FFFFFF",
  surfaceSubtle: "#EFEDE4", // surface-2
  line: "#E2DED3", // border
  lineStrong: "#CBC5B5", // border-strong
  content: "#17271E", // fg
  contentSecondary: "#3F5247", // fg-muted
  contentMuted: "#5E6F64", // fg-subtle
  success: "#1B7F46",
  warning: "#8A5A00",
  danger: "#B3261E",
} as const;

/** Macro chart colors (protein / carbs / fat) — match the web macro accents. */
export const macroColors = {
  protein: "#15663C", // brand green
  carbs: "#8A5A00", // deep amber
  fat: "#B3261E", // danger red
} as const;

/** Map a goal status token to its hex (for inline ring/bar fills). */
export const statusColor: Record<"success" | "warning" | "danger", string> = {
  success: colors.success,
  warning: colors.warning,
  danger: colors.danger,
};

/** Standard pressed-state opacity for Pressables. */
export const PRESSED_OPACITY = 0.7;

/** Minimum accessible touch target (px). */
export const HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 } as const;
