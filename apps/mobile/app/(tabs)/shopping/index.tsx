import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { usePlanStore, useShoppingStore } from "../../../src/store";
import { EmptyState, Screen } from "../../../src/ui";
import { GroceryList } from "../../../src/features/shopping/GroceryList";

export default function GroceryListScreen() {
  const { t } = useTranslation();
  const revision = usePlanStore((s) => s.currentRevision);
  const events = useShoppingStore((s) => s.events);
  const getLineStates = useShoppingStore((s) => s.getLineStates);

  const lineStates = useMemo(() => getLineStates(), [events, getLineStates]);

  const hasUnavailable = useMemo(
    () => [...lineStates.values()].some((s) => s.status === "not_available"),
    [lineStates],
  );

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
      />
    </Screen>
  );
}
