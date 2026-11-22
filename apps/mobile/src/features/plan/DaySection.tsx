import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { PlanDay } from "../../../../../packages/core/src/planner/search";
import { colors, radius, spacing, typography } from "../../ui/theme";
import { weekdayIndex } from "./MealBadge";

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00");
  return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, "0")}`;
}

interface DaySectionProps {
  date: string;
  /** cooking-day info; absent on revisions saved before S6.6 */
  day?: PlanDay;
  children: React.ReactNode;
}

/** One day of the week view. Cooking days get a tinted background, an accent border and a cooking badge.
 *  Uncovered days (outside fridge reach of their cooking day) show an explicit empty state, never silently blank. */
export function DaySection({ date, day, children }: DaySectionProps) {
  const { t } = useTranslation();
  const dayNames = t("week.day_names", { returnObjects: true }) as string[];
  const cooking = day?.isCookingDay === true;
  const uncovered = day?.uncovered === true;
  const hasMeals = React.Children.count(children) > 0;
  const feeds = cooking && day!.spans ? day!.spans.split(",").length : 0;

  return (
    <View style={[styles.section, cooking && styles.cookingSection, uncovered && styles.uncoveredSection]}>
      <View style={styles.header}>
        <Text style={styles.dayName}>{dayNames[weekdayIndex(date)] ?? date}</Text>
        <Text style={styles.dayDate}>{formatDate(date)}</Text>
      </View>
      {cooking && (
        <View style={styles.cookRow}>
          <View style={styles.cookBadge}>
            <Text style={styles.cookBadgeText}>{`👨‍🍳 ${t("week.cooking_day")}`}</Text>
          </View>
          <Text style={styles.cookMeta}>{t("week.cooking_minutes", { min: day!.estimatedCookingMinutes })}</Text>
          {feeds > 1 && <Text style={styles.cookMeta}>{t("week.feeds_days", { count: feeds })}</Text>}
        </View>
      )}
      {uncovered && !hasMeals ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>{`⚠️ ${t("week.no_meal_planned")}`}</Text>
        </View>
      ) : (
        children
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: spacing.lg },
  cookingSection: {
    backgroundColor: colors.cookTint,
    borderLeftWidth: 4,
    borderLeftColor: colors.cook,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: spacing.sm,
  },
  dayName: { fontSize: typography.sizes.lg, fontWeight: typography.weights.semibold, color: colors.text },
  dayDate: { fontSize: typography.sizes.sm, color: colors.muted },
  cookRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.sm },
  cookBadge: { backgroundColor: colors.cook, borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  cookBadgeText: { color: colors.surface, fontSize: typography.sizes.xs, fontWeight: typography.weights.semibold },
  cookMeta: { fontSize: typography.sizes.xs, color: colors.cook, fontWeight: typography.weights.medium },
  uncoveredSection: {
    backgroundColor: "#FFFBEB",
    borderLeftWidth: 4,
    borderLeftColor: "#F59E0B",
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  emptyBox: {
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderStyle: "dashed",
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    alignItems: "center",
  },
  emptyText: { fontSize: typography.sizes.sm, color: "#92400E", textAlign: "center" },
});
