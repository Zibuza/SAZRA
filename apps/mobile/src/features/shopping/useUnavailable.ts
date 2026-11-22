import { useMemo } from "react";
import { useShoppingStore } from "../../store";
import { rebuildSession, unavailableIngredientIds } from "../../../../../packages/core/src/shopping/session";

/** Ingredient ids currently marked NOT_AVAILABLE in the shopping session, sorted. */
export function useUnavailableIngredients(): string[] {
  const events = useShoppingStore((s) => s.events);
  return useMemo(() => unavailableIngredientIds(rebuildSession(events)), [events]);
}
