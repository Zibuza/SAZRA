import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { cookSlotKey, usePlanStore, useRepriceStore } from "../../store";
import type { SerializedCookSlot } from "../../store";
import type { WeightProfile } from "../../../../../packages/core/src/planner/search";
import { Chip } from "../../ui";
import { colors, spacing, typography } from "../../ui/theme";
import { MealCard } from "./MealCard";
import { DaySection } from "./DaySection";
import { SwapSheet } from "./SwapSheet";
import { WeekSummaryCard } from "./WeekSummaryCard";
import { PriceChangeSummary } from "../shopping/PriceChangeSummary";
import { computeSpending } from "../../../../../packages/core/src/shopping/totals";
import { cardsByDate } from "./weekCards";
import { useReplaceFlow } from "./useReplaceFlow";
import { useHighlightScroll } from "./useHighlightScroll";

const PROFILE_LABELS: Record<WeightProfile, string> = {
  LOWEST_CHECKOUT_COST: "week.cheapest",
  LOWEST_COOKING_EFFORT: "week.easiest",
  MORE_VARIETY: "week.variety",
};

export function WeekView() {
  const { t } = useTranslation();
  const router = useRouter();
  const alternatives = usePlanStore((s) => s.alternatives);
  const selectedIndex = usePlanStore((s) => s.selectedAlternativeIndex);
  const selectAlternative = usePlanStore((s) => s.selectAlternative);
  const revision = usePlanStore((s) => s.currentRevision);
  const [swapSlot, setSwapSlot] = useState<SerializedCookSlot | null>(null);
  const currentBasketFromStore = useRepriceStore((s) => s.currentBasket);

  const flow = useReplaceFlow(revision);
  const { scrollRef, onDayLayout } = useHighlightScroll(flow.highlightSlot, flow.highlightCookSlot, setSwapSlot);

  if (!revision) return null;

  const hasAlternatives = alternatives.length > 1;
  const grouped = cardsByDate(revision);
  const sortedDates = Array.from(grouped.keys()).sort();
  const dayInfo = new Map((revision.days ?? []).map((d) => [d.date, d]));

  // Current basket: use repriced version if available, else fall back to planned.
  const currentBasket = currentBasketFromStore ?? revision.basket;
  const { basket } = revision;
  // only NOT_AVAILABLE lines are passed: a skipped missing ingredient makes the total partial
  const spending = computeSpending(basket, currentBasket, flow.unavailableLineStates);
  const displayTotal = spending.currentTotalTetri ?? currentBasket.knownSubtotalTetri;
  const isPartial = spending.currentTotalTetri === null;

  const changedLines = spending.lineDeltas.filter(
    (d) => d.plannedLineTetri !== null && d.currentLineTetri !== null && d.deltaTetri !== 0,
  );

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

      <WeekSummaryCard
        revision={revision}
        currentBasket={currentBasket}
        displayTotalTetri={displayTotal}
        isPartial={isPartial}
      />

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
});
