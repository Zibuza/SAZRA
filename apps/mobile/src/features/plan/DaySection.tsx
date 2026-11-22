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
 *  Empty meal slots (uncovered days, or no recipe fit) show an explicit empty state per slot, never silently blank. */
export function DaySection({ date, day, children }: DaySectionProps) {
  const { t } = useTranslation();
  const dayNames = t("week.day_names", { returnObjects: true }) as string[];
  const cooking = day?.isCookingDay === true;
  const uncovered = day?.uncovered === true;
  const hasMeals = React.Children.count(children) > 0;
  // per-slot status (S6.9b); revisions saved earlier have none and fall back to the whole-day empty state
  const slotStatus = day?.slotStatus ?? null;
  const emptySlots = (slotStatus ?? []).filter((s) => s.status !== "PLANNED");
  const allEmpty = slotStatus ? slotStatus.length > 0 && emptySlots.length === slotStatus.length && !hasMeals : uncovered && !hasMeals;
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
      {allEmpty ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>{`⚠️ ${t("week.no_meal_planned")}`}</Text>
        </View>
      ) : (
        <>
          {children}
          {emptySlots.map((s) => (
            <View key={s.mealType} style={styles.emptyBox}>
              <Text style={styles.emptyText}>{`⚠️ ${t(`week.meal_${s.mealType}`)}: ${t("week.no_meal_planned")}`}</Text>
            </View>
          ))}
        </>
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
    backgroundColor: "#FEF3C7",
    borderLeftWidth: 4,
    borderLeftColor: colors.warn,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  emptyBox: {
    borderWidth: 1,
    borderColor: colors.warn,
    borderStyle: "dashed",
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  emptyText: { fontSize: typography.sizes.sm, color: "#92400E", textAlign: "center" },
});
