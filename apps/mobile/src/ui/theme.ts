export const colors = {
  accent: "#0D7C66",
  background: "#FAFAFA",
  surface: "#FFFFFF",
  text: "#1A1A1A",
  muted: "#6B7280",
  error: "#DC2626",
  success: "#16A34A",
  border: "#E5E7EB",
  overlay: "rgba(0,0,0,0.4)",
  /** cooking-day accent and day-section tint */
  cook: "#C2410C",
  cookTint: "#FFF7ED",
  leftover: "#1D4ED8",
  leftoverTint: "#EFF6FF",
  quick: "#A16207",
  quickTint: "#FEFCE8",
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
  sm: 4,
  md: 8,
  lg: 16,
  full: 9999,
} as const;

export const shadow = {
  card: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
} as const;

export const typography = {
  // system font for Georgian support
  fontFamily: undefined as string | undefined,
  sizes: {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 17,
    xl: 20,
    xxl: 24,
    xxxl: 30,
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
  borderRadius: radius.md,
  ...shadow.card,
  padding: spacing.lg,
} as const;
