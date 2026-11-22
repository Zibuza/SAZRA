import React, { useMemo, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
function uid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}
import { usePlanStore, useShoppingStore } from "../../../src/store";
import { EmptyState, Screen } from "../../../src/ui";
import { ShoppingMode } from "../../../src/features/shopping/ShoppingMode";
import { UnavailableSheet } from "../../../src/features/shopping/UnavailableSheet";

export default function ShoppingModeScreen() {
  const { t } = useTranslation();
  const revision = usePlanStore((s) => s.currentRevision);
  const addEvent = useShoppingStore((s) => s.addEvent);
  const events = useShoppingStore((s) => s.events);
  const getLineStates = useShoppingStore((s) => s.getLineStates);

  const lineStates = useMemo(() => getLineStates(), [events, getLineStates]);
  // ingredient whose "not available" tap opened the replace-or-skip sheet
  const [unavailableIngredient, setUnavailableIngredient] = useState<string | null>(null);
  const closeUnavailable = useCallback(() => setUnavailableIngredient(null), []);

  const handleCheck = useCallback(
    (lineId: string) =>
      addEvent({ id: uid(), lineId, type: "CHECK", localTime: new Date().toISOString() }),
    [addEvent],
  );

  const handleUncheck = useCallback(
    (lineId: string) =>
      addEvent({ id: uid(), lineId, type: "UNCHECK", localTime: new Date().toISOString() }),
    [addEvent],
  );

  const handlePaid = useCallback(
    (lineId: string, paidTetri: number) =>
      addEvent({ id: uid(), lineId, type: "PAID", paidTetri, localTime: new Date().toISOString() }),
    [addEvent],
  );

  const handleWeighed = useCallback(
    (lineId: string, quantity: number, paidTetri: number) =>
      addEvent({ id: uid(), lineId, type: "WEIGHED", quantity, paidTetri, localTime: new Date().toISOString() }),
    [addEvent],
  );

  // basket lines are keyed by ingredientId, so the line id is the ingredient id
  const handleNotAvailable = useCallback(
    (lineId: string) => {
      addEvent({ id: uid(), lineId, ingredientId: lineId, type: "NOT_AVAILABLE", localTime: new Date().toISOString() });
      setUnavailableIngredient(lineId);
    },
    [addEvent],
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
      <ShoppingMode
        lines={revision.basket.lines}
        lineStates={lineStates}
        onCheck={handleCheck}
        onUncheck={handleUncheck}
        onPaid={handlePaid}
        onWeighed={handleWeighed}
        onNotAvailable={handleNotAvailable}
      />
      <UnavailableSheet ingredientId={unavailableIngredient} onClose={closeUnavailable} />
    </Screen>
  );
}
