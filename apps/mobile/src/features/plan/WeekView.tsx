import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { usePlanStore } from "../../store";
import type { PlanRevision, SerializedCookSlot } from "../../store";
import type { WeightProfile } from "../../../../../packages/core/src/planner/search";
import { Chip, MoneyText, StatusBadge } from "../../ui";
import { colors, spacing, typography, cardStyle } from "../../ui/theme";
import { MealCard } from "./MealCard";
import { SwapSheet } from "./SwapSheet";

const PROFILE_LABELS: Record<WeightProfile, string> = {
  LOWEST_CHECKOUT_COST: "week.cheapest",
  LOWEST_COOKING_EFFORT: "week.easiest",
  MORE_VARIETY: "week.variety",
};

function groupByDate(slots: SerializedCookSlot[]): Map<string, SerializedCookSlot[]> {
  const map = new Map<string, SerializedCookSlot[]>();
  for (const slot of slots) {
    const list = map.get(slot.date) ?? [];
    list.push(slot);
    map.set(slot.date, list);
  }
  return map;
}

function dayLabel(dateStr: string, dayNames: string[]): string {
  const d = new Date(dateStr + "T12:00:00");
  const dow = d.getDay();
  const idx = dow === 0 ? 6 : dow - 1;
  return dayNames[idx] ?? dateStr;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00");
  return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function WeekView() {
  const { t } = useTranslation();
  const router = useRouter();
  const alternatives = usePlanStore((s) => s.alternatives);
  const selectedIndex = usePlanStore((s) => s.selectedAlternativeIndex);
  const selectAlternative = usePlanStore((s) => s.selectAlternative);
  const revision = usePlanStore((s) => s.currentRevision);
  const [swapSlot, setSwapSlot] = useState<SerializedCookSlot | null>(null);

  if (!revision) return null;

  const hasAlternatives = alternatives.length > 1;
  const dayNames = t("week.day_names", { returnObjects: true }) as string[];
  const grouped = groupByDate(revision.cookSlots);
  const sortedDates = Array.from(grouped.keys()).sort();

  const { basket, budget } = revision;
  const isPartial = basket.completeTotalTetri === null;
  const displayTotal = basket.completeTotalTetri ?? basket.knownSubtotalTetri;

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Text style={styles.header}>{t("week.this_week")}</Text>

      {hasAlternatives && (
        <View style={styles.chips}>
          {alternatives.map((alt, i) => (
            <Chip
              key={alt.id}
              label={t(PROFILE_LABELS[alt.profile])}
              selected={i === selectedIndex}
              onPress={() => selectAlternative(i)}
            />
          ))}
        </View>
      )}

      <View style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>
            {isPartial ? t("week.partial_total") : t("week.total")}
          </Text>
          <MoneyText tetri={displayTotal} size="xl" partial={isPartial} />
        </View>
        <Text style={styles.coverage}>
          {t("week.coverage", {
            priced: basket.coverage.pricedLines,
            required: basket.coverage.requiredLines,
          })}
        </Text>
        {budget.headroomTetri !== null && (
          <View style={styles.headroomRow}>
            <BudgetBadge budget={budget} t={t} />
            <MoneyText
              tetri={Math.abs(budget.headroomTetri)}
              size="sm"
              style={budget.headroomTetri < 0 ? { color: colors.error } : undefined}
            />
          </View>
        )}
        {budget.status === "AFFORDABILITY_UNDETERMINED" && (
          <StatusBadge status="warning" label={t("week.undetermined")} />
        )}
      </View>

      {sortedDates.map((date) => {
        const slots = grouped.get(date) ?? [];
        return (
          <View key={date} style={styles.daySection}>
            <View style={styles.dayHeader}>
              <Text style={styles.dayName}>{dayLabel(date, dayNames)}</Text>
              <Text style={styles.dayDate}>{formatDate(date)}</Text>
            </View>
            {slots.map((slot) => (
              <MealCard
                key={`${slot.date}-${slot.mealType}-${slot.recipeId}`}
                slot={slot}
                basketLines={basket.lines}
                onPress={() =>
                  router.push({
                    pathname: "/(tabs)/week/recipe",
                    params: { recipeId: slot.recipeId, servings: String(slot.servings) },
                  })
                }
                onSwap={() => setSwapSlot(slot)}
              />
            ))}
          </View>
        );
      })}
      <SwapSheet
        slot={swapSlot}
        visible={swapSlot !== null}
        onClose={() => setSwapSlot(null)}
      />
    </ScrollView>
  );
}

function BudgetBadge({ budget, t }: { budget: PlanRevision["budget"]; t: ReturnType<typeof useTranslation>["t"] }) {
  if (budget.headroomTetri !== null && budget.headroomTetri >= 0) {
    return <StatusBadge status="ok" label={t("week.headroom")} />;
  }
  if (budget.headroomTetri !== null && budget.headroomTetri < 0) {
    return <StatusBadge status="error" label={t("week.over_budget")} />;
  }
  return null;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  header: {
    fontSize: typography.sizes.xxl,
    fontWeight: typography.weights.bold,
    color: colors.text,
    marginBottom: spacing.md,
  },
  chips: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.lg,
    flexWrap: "wrap",
  },
  summaryCard: {
    ...cardStyle,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryLabel: {
    fontSize: typography.sizes.md,
    color: colors.muted,
    fontWeight: typography.weights.medium,
  },
  coverage: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
  },
  headroomRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  daySection: {
    marginBottom: spacing.lg,
  },
  dayHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: spacing.sm,
  },
  dayName: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.text,
  },
  dayDate: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
  },
});
