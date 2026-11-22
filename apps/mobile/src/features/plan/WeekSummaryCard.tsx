import React from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useRepriceStore } from "../../store";
import type { PlanRevision } from "../../store";
import type { BasketResult } from "../../../../../packages/core/src/pricing/basket";
import { MoneyText, StatusBadge } from "../../ui";
import { colors, spacing, typography, radius, shadow } from "../../ui/theme";
import { loadLocalCatalog } from "../../data/catalog";

interface WeekSummaryCardProps {
  revision: PlanRevision;
  /** repriced basket when there is one, else the planned basket */
  currentBasket: BasketResult;
  displayTotalTetri: number;
  isPartial: boolean;
}

/** Week total, coverage, budget headroom, cooking summary and the reprice button. */
export function WeekSummaryCard({ revision, currentBasket, displayTotalTetri, isPartial }: WeekSummaryCardProps) {
  const { t } = useTranslation();
  const isRepricing = useRepriceStore((s) => s.isRepricing);
  const reprice = useRepriceStore((s) => s.reprice);
  const { budget, summary } = revision;
  const uncoveredCount = revision.uncoveredDays?.length ?? 0;
  const eatingTotal = revision.request.eatingDays.length;

  function handleReprice() {
    const demands = revision.basketDemands;
    if (!demands || demands.length === 0) return;
    const catalog = loadLocalCatalog(revision.request.branchId);
    reprice(demands, catalog.catalog, revision.request.branchId);
  }

  return (
    <View style={styles.summaryCard}>
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>
          {isPartial ? t("week.partial_total") : t("week.total")}
        </Text>
        <MoneyText tetri={displayTotalTetri} size="xl" partial={isPartial} />
      </View>
      <Text style={styles.coverage}>
        {t("week.coverage", {
          priced: currentBasket.coverage.pricedLines,
          required: currentBasket.coverage.requiredLines,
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
      {summary && (
        <Text style={styles.coverage}>
          {t("week.summary_cooking", {
            days: summary.totalCookingDays,
            hours: summary.totalCookingHours,
            avg: summary.avgCookingMinutesPerCookingDay,
            recipes: summary.distinctRecipes,
          })}
        </Text>
      )}
      {uncoveredCount > 0 && eatingTotal > 0 && (
        <Text style={styles.uncoveredLine}>
          {`⚠️ ${t("week.days_covered", { covered: eatingTotal - uncoveredCount, total: eatingTotal })}`}
        </Text>
      )}
      {budget.status === "AFFORDABILITY_UNDETERMINED" && (
        <StatusBadge status="warning" label={t("week.undetermined")} />
      )}
      {revision.basketDemands && revision.basketDemands.length > 0 && (
        <TouchableOpacity
          style={[styles.repriceBtn, isRepricing && styles.repriceBtnDisabled]}
          onPress={handleReprice}
          disabled={isRepricing}
          activeOpacity={0.7}
        >
          {isRepricing ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <Text style={styles.repriceBtnText}>{t("week.reprice")}</Text>
          )}
        </TouchableOpacity>
      )}
    </View>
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
  summaryCard: {
    backgroundColor: colors.cardWarm,
    borderRadius: radius.lg,
    padding: spacing.lg,
    ...shadow.card,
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
  uncoveredLine: {
    fontSize: typography.sizes.sm,
    color: "#92400E",
    fontWeight: typography.weights.medium,
  },
  headroomRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  repriceBtn: {
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderWidth: 1.5,
    borderColor: colors.accent,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    alignSelf: "flex-start",
    minHeight: 36,
    justifyContent: "center",
  },
  repriceBtnDisabled: {
    opacity: 0.5,
  },
  repriceBtnText: {
    fontSize: typography.sizes.sm,
    color: colors.accent,
    fontWeight: typography.weights.semibold,
  },
});
