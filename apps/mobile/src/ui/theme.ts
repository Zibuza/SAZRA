export const colors = {
  /** Deep Green — primary brand, primary buttons, borders, headings on brand surfaces */
  accent: "#0B6B4A",
  /** Fresh Green — active/selected state tint and success */
  active: "#22C55E",
  /** Light Neutral — screen background */
  background: "#F3F5F4",
  /** White — cards, inputs, tab bar */
  surface: "#FFFFFF",
  /** Mint Green — selected card tint, soft highlight */
  softBg: "#DDF7EB",
  /** Warm Sand — summary cards, hero surfaces */
  cardWarm: "#F8EEDB",
  /** Warm Amber — food accent, warnings, shopping CTA */
  warn: "#F59E0B",
  /** Charcoal — body text, icons */
  text: "#1F2937",
  muted: "#6B7280",
  border: "#E5E7EB",
  /** Status colors */
  error: "#EF4444",
  success: "#22C55E",
  info: "#3B82F6",
  overlay: "rgba(0,0,0,0.4)",
  /** Meal-type strip colors */
  cook: "#22C55E",
  cookTint: "#DDF7EB",
  leftover: "#F59E0B",
  leftoverTint: "#FEF3C7",
  quick: "#9CA3AF",
  quickTint: "#F3F5F4",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999,
} as const;

export const shadow = {
  card: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  raised: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
} as const;

export const typography = {
  // system font for Georgian support
  fontFamily: undefined as string | undefined,
  sizes: {
    xs: 11,
    sm: 12,
    md: 14,
    lg: 16,
    xl: 18,
    xxl: 24,
    xxxl: 32,
  },
  weights: {
    regular: "400" as const,
    medium: "500" as const,
    semibold: "600" as const,
    bold: "700" as const,
  },
} as const;

export const minTouchTarget = 48;

export const cardStyle = {
  backgroundColor: colors.surface,
  borderRadius: radius.lg,
  ...shadow.card,
  padding: spacing.lg,
} as const;
