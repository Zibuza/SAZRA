import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { cookSlotKey, usePlanStore, useRepriceStore } from "../../store";
import type { PlanRevision, SerializedCookSlot } from "../../store";
import type { MealSlotType, WeightProfile } from "../../../../../packages/core/src/planner/search";
import { Chip, MoneyText, StatusBadge } from "../../ui";
import { colors, spacing, typography, cardStyle } from "../../ui/theme";
import { MealCard } from "./MealCard";
import { DaySection } from "./DaySection";
import { SwapSheet } from "./SwapSheet";
import { PriceChangeSummary } from "../shopping/PriceChangeSummary";
import { computeSpending } from "../../../../../packages/core/src/shopping/totals";
import { loadLocalCatalog } from "../../data/catalog";
import { useReplaceFlow } from "./useReplaceFlow";

const PROFILE_LABELS: Record<WeightProfile, string> = {
  LOWEST_CHECKOUT_COST: "week.cheapest",
  LOWEST_COOKING_EFFORT: "week.easiest",
  MORE_VARIETY: "week.variety",
};

interface DayCard {
  key: string;
  /** what the card shows (servings = cooked batch size) */
  slot: SerializedCookSlot;
  /** the cook slot a swap replaces */
  swapSlot: SerializedCookSlot;
  type?: MealSlotType;
  cookDate?: string;
  cookSlotId?: string;
}

/** Cards per date: eaten meals when the revision has them, else the legacy cook slots. */
function cardsByDate(revision: PlanRevision): Map<string, DayCard[]> {
  const map = new Map<string, DayCard[]>();
  const add = (date: string, card: DayCard) => map.set(date, [...(map.get(date) ?? []), card]);
  for (const d of revision.days ?? []) map.set(d.date, []);
  if (revision.meals) {
    const byId = new Map(revision.cookSlots.filter((c) => c.id).map((c) => [c.id!, c]));
    for (const m of revision.meals) {
      const slot: SerializedCookSlot = {
        date: m.date, mealType: m.mealType, recipeId: m.recipeId,
        recipeTitle_ka: m.recipeTitle_ka, recipeTitle_en: m.recipeTitle_en, servings: m.scaledServings,
      };
      add(m.date, {
        key: `${m.date}-${m.mealType}-${m.recipeId}`, slot, swapSlot: byId.get(m.cookSlotId) ?? slot,
        type: m.type, cookDate: m.cookDate, cookSlotId: m.cookSlotId,
      });
    }
    // Cook-only days have no eating meals; show ALL their cook slots directly.
    // The length===0 guard was blocking every cook slot after the first on the same date.
    const datesWithMeals = new Set(revision.meals.map((m) => m.date));
    for (const s of revision.cookSlots) {
      if (!datesWithMeals.has(s.date)) {
        add(s.date, { key: `${s.date}-${s.mealType}-${s.recipeId}`, slot: s, swapSlot: s, type: s.type ?? "fresh", cookSlotId: s.id });
      }
    }
  } else {
    for (const s of revision.cookSlots) add(s.date, { key: `${s.date}-${s.mealType}-${s.recipeId}`, slot: s, swapSlot: s, cookSlotId: s.id });
  }
  return map;
}

export function WeekView() {
  const { t } = useTranslation();
  const router = useRouter();
  const alternatives = usePlanStore((s) => s.alternatives);
  const selectedIndex = usePlanStore((s) => s.selectedAlternativeIndex);
  const selectAlternative = usePlanStore((s) => s.selectAlternative);
  const revision = usePlanStore((s) => s.currentRevision);
  const [swapSlot, setSwapSlot] = useState<SerializedCookSlot | null>(null);

  const currentBasketFromStore = useRepriceStore((s) => s.currentBasket);
  const isRepricing = useRepriceStore((s) => s.isRepricing);
  const reprice = useRepriceStore((s) => s.reprice);

  const flow = useReplaceFlow(revision);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const dayY = useRef(new Map<string, number>());
  const openedFor = useRef<string | null>(null);
  const scrolledFor = useRef<string | null>(null);
  const highlightDate = flow.highlightCookSlot?.date ?? null;

  // arriving from the shopping list: open the swap sheet for the slot to replace, once per request
  useEffect(() => {
    if (!flow.highlightSlot) {
      openedFor.current = null;
      scrolledFor.current = null;
      return;
    }
    if (openedFor.current === flow.highlightSlot || !flow.highlightCookSlot) return;
    openedFor.current = flow.highlightSlot;
    setSwapSlot(flow.highlightCookSlot);
    const y = highlightDate ? dayY.current.get(highlightDate) : undefined;
    if (y !== undefined) {
      scrolledFor.current = flow.highlightSlot;
      scrollRef.current?.scrollTo({ y, animated: true });
    }
  }, [flow.highlightSlot, flow.highlightCookSlot, highlightDate]);

  function onDayLayout(date: string, y: number) {
    dayY.current.set(date, y);
    if (date === highlightDate && flow.highlightSlot && scrolledFor.current !== flow.highlightSlot) {
      scrolledFor.current = flow.highlightSlot;
      scrollRef.current?.scrollTo({ y, animated: true });
    }
  }

  if (!revision) return null;

  const hasAlternatives = alternatives.length > 1;
  const grouped = cardsByDate(revision);
  const sortedDates = Array.from(grouped.keys()).sort();
  const dayInfo = new Map((revision.days ?? []).map((d) => [d.date, d]));
  const summary = revision.summary;
  const uncoveredCount = revision.uncoveredDays?.length ?? 0;
  const eatingTotal = revision.request.eatingDays.length;

  // Current basket: use repriced version if available, else fall back to planned.
  const currentBasket = currentBasketFromStore ?? revision.basket;
  const { basket, budget } = revision;
  // only NOT_AVAILABLE lines are passed: a skipped missing ingredient makes the total partial
  const spending = computeSpending(basket, currentBasket, flow.unavailableLineStates);
  const displayTotal = spending.currentTotalTetri ?? currentBasket.knownSubtotalTetri;
  const isPartial = spending.currentTotalTetri === null;

  const changedLines = spending.lineDeltas.filter(
    (d) => d.plannedLineTetri !== null && d.currentLineTetri !== null && d.deltaTetri !== 0,
  );

  function handleReprice() {
    const demands = revision?.basketDemands;
    if (!demands || demands.length === 0) return;
    const catalog = loadLocalCatalog(revision!.request.branchId);
    reprice(demands, catalog.catalog, revision!.request.branchId);
  }

  return (
    <ScrollView ref={scrollRef} style={styles.scroll} contentContainerStyle={styles.container}>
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

      {changedLines.length > 0 && currentBasketFromStore && (
        <PriceChangeSummary lineDeltas={spending.lineDeltas} currentLines={currentBasket.lines} />
      )}

      {sortedDates.map((date) => (
        <View key={date} onLayout={(e) => onDayLayout(date, e.nativeEvent.layout.y)}>
        <DaySection date={date} day={dayInfo.get(date)}>
          {(grouped.get(date) ?? []).map((card) => (
            <MealCard
              key={card.key}
              slot={card.slot}
              type={card.type}
              cookDate={card.cookDate}
              basketLines={basket.lines}
              flag={flow.flagFor(card.swapSlot)}
              onPress={() =>
                router.push({
                  pathname: "/(tabs)/week/recipe",
                  params: {
                    recipeId: card.slot.recipeId,
                    servings: String(card.slot.servings),
                    cookSlotId: card.cookSlotId ?? "",
                  },
                })
              }
              onSwap={() => setSwapSlot(card.swapSlot)}
            />
          ))}
        </DaySection>
        </View>
      ))}
      <SwapSheet
        slot={swapSlot}
        visible={swapSlot !== null}
        onClose={() => setSwapSlot(null)}
        excludeIngredients={flow.excludeFor(swapSlot)}
        unavailableIngredients={flow.unavailable}
        onSwapped={() => {
          if (swapSlot && cookSlotKey(swapSlot) === flow.highlightSlot) flow.clearHighlight();
        }}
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
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 6,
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
