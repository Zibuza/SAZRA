import { useCallback, useMemo } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import type { PlanRevision, SerializedCookSlot } from "../../store";
import { cookSlotKey, useShoppingStore } from "../../store";
import { getAffectedRecipes } from "../../../../../packages/core/src/planner/affected";
import { rebuildSession, unavailableIngredientIds } from "../../../../../packages/core/src/shopping/session";
import type { ShoppingSessionState } from "../../../../../packages/core/src/shopping/session";
import { resolveCookSlots } from "./swapRequest";

export type CardFlag = "replace" | "unavailable" | undefined;

/**
 * State for the "ingredient not in store" flow on the week view:
 * the slot the shopping list asked to replace (?highlightSlot=&excludeIngredient=),
 * every slot whose recipe needs an unavailable ingredient, and what a swap must exclude.
 */
export function useReplaceFlow(revision: PlanRevision | null) {
  const params = useLocalSearchParams<{ highlightSlot?: string; excludeIngredient?: string }>();
  const router = useRouter();
  const events = useShoppingStore((s) => s.events);
  const highlightSlot = params.highlightSlot || null;
  const excludeParam = params.excludeIngredient || null;

  const session = useMemo(() => rebuildSession(events), [events]);
  const unavailable = useMemo(() => unavailableIngredientIds(session), [session]);

  /** only the NOT_AVAILABLE lines: enough to mark the total partial without subtracting bought ones */
  const unavailableLineStates = useMemo<ShoppingSessionState>(
    () => new Map([...session].filter(([, s]) => s.status === "not_available")),
    [session],
  );

  const flaggedSlots = useMemo(() => {
    const keys = new Set<string>();
    if (!revision || unavailable.length === 0) return keys;
    const cookSlots = resolveCookSlots(revision);
    for (const id of unavailable) {
      for (const a of getAffectedRecipes({ cookSlots }, id)) keys.add(a.slotKey);
    }
    return keys;
  }, [revision, unavailable]);

  /** every unavailable ingredient plus the one the shopping list passed (it may predate the event) */
  const allExcluded = useMemo(
    () => [...new Set([...unavailable, ...(excludeParam ? [excludeParam] : [])])].sort(),
    [unavailable, excludeParam],
  );

  const flagFor = useCallback(
    (slot: SerializedCookSlot): CardFlag => {
      const key = cookSlotKey(slot);
      if (key === highlightSlot) return "replace";
      return flaggedSlots.has(key) ? "unavailable" : undefined;
    },
    [highlightSlot, flaggedSlots],
  );

  /** a flagged slot's replacement must avoid every missing ingredient; other swaps are unfiltered */
  const excludeFor = useCallback(
    (slot: SerializedCookSlot | null): string[] => (slot && flagFor(slot) ? allExcluded : []),
    [flagFor, allExcluded],
  );

  const clearHighlight = useCallback(() => {
    if (highlightSlot || excludeParam) router.setParams({ highlightSlot: "", excludeIngredient: "" });
  }, [router, highlightSlot, excludeParam]);

  const highlightCookSlot = useMemo(
    () => (highlightSlot && revision ? revision.cookSlots.find((s) => cookSlotKey(s) === highlightSlot) ?? null : null),
    [highlightSlot, revision],
  );

  return { highlightSlot, highlightCookSlot, unavailable, unavailableLineStates, flagFor, excludeFor, clearHighlight };
}
