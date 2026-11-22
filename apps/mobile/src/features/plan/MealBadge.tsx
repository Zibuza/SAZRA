import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { MealSlotType } from "../../../../../packages/core/src/planner/search";
import { colors, radius, spacing, typography } from "../../ui/theme";

const BADGES: Record<MealSlotType, { icon: string; key: string; fg: string; bg: string }> = {
  fresh: { icon: "🔥", key: "week.badge_fresh", fg: colors.cook, bg: colors.cookTint },
  leftover: { icon: "🍱", key: "week.badge_leftover", fg: colors.leftover, bg: colors.leftoverTint },
  quick: { icon: "⚡", key: "week.badge_quick", fg: colors.quick, bg: colors.quickTint },
};

/** Weekday index (Mon = 0) of an ISO date */
export function weekdayIndex(dateStr: string): number {
  const dow = new Date(dateStr + "T12:00:00").getDay();
  return dow === 0 ? 6 : dow - 1;
}

interface MealBadgeProps {
  type: MealSlotType;
  /** leftovers: the date the food was prepared */
  cookDate?: string;
}

export function MealBadge({ type, cookDate }: MealBadgeProps) {
  const { t } = useTranslation();
  const b = BADGES[type];
  const daysOn = t("week.day_names_on", { returnObjects: true }) as string[];
  const preparedOn = type === "leftover" && cookDate
    ? t("week.prepared_on", { day: daysOn[weekdayIndex(cookDate)] ?? cookDate })
    : null;

  return (
    <View style={styles.row}>
      <View style={[styles.pill, { backgroundColor: b.bg }]}>
        <Text style={[styles.label, { color: b.fg }]}>{`${b.icon} ${t(b.key)}`}</Text>
      </View>
      {preparedOn && <Text style={styles.subtitle}>{preparedOn}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.xs, flexWrap: "wrap" },
  pill: { borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  label: { fontSize: typography.sizes.xs, fontWeight: typography.weights.semibold },
  subtitle: { fontSize: typography.sizes.xs, color: colors.muted },
});
