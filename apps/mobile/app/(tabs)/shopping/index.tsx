import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { usePlanStore, useShoppingStore, useRepriceStore } from "../../../src/store";
import { EmptyState, Screen } from "../../../src/ui";
import { GroceryList } from "../../../src/features/shopping/GroceryList";
import { SpendingReview } from "../../../src/features/shopping/SpendingReview";
import { computeSpending } from "../../../../../packages/core/src/shopping/totals";

export default function GroceryListScreen() {
  const { t } = useTranslation();
  const revision = usePlanStore((s) => s.currentRevision);
  const events = useShoppingStore((s) => s.events);
  const getLineStates = useShoppingStore((s) => s.getLineStates);
  const currentBasketFromStore = useRepriceStore((s) => s.currentBasket);
  const lastRepricedAt = useRepriceStore((s) => s.lastRepricedAt);

  const lineStates = useMemo(() => getLineStates(), [events, getLineStates]);

  // only lines still in the basket count: a swap may have dropped the missing ingredient
  const hasUnavailable = useMemo(
    () => (revision?.basket.lines ?? []).some((l) => lineStates.get(l.ingredientId)?.status === "not_available"),
    [lineStates, revision],
  );

  const spending = useMemo(() => {
    if (!revision) return null;
    const currentBasket = currentBasketFromStore ?? revision.basket;
    return computeSpending(revision.basket, currentBasket, lineStates);
  }, [revision, currentBasketFromStore, lineStates]);

  if (!revision) {
    return (
      <Screen>
        <EmptyState
          title={t("empty.shopping_title")}
          description={t("empty.shopping_description")}
        />
      </Screen>
    );
  }

  return (
    <Screen scroll={false} style={{ padding: 0 }}>
      <GroceryList
        lines={revision.basket.lines}
        lineStates={lineStates}
        hasUnavailable={hasUnavailable}
        spendingHeader={
          spending ? (
            <SpendingReview
              plannedTotalTetri={spending.plannedTotalTetri}
              currentTotalTetri={spending.currentTotalTetri}
              paidSoFarTetri={spending.paidSoFarTetri}
              lastRepricedAt={lastRepricedAt}
            />
          ) : undefined
        }
      />
    </Screen>
  );
}
