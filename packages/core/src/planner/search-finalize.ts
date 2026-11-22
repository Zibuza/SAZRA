import { computeDemand } from "./demand";
import { applyPantryOffset } from "./pantry";
import type { Demand } from "../pricing/basket";
import { priceBasket } from "../pricing/basket";
import { evaluateBudget } from "./budget";
import type { GeneratePlansRequest, PlanDay, PlanOption, UnfilledSlot, WeightProfile } from "./search-types";
import { shapePlan } from "./search-output";
import type { SearchContext } from "./search-beam";
import type { BeamState, MealNode, UnfilledNode } from "./search-state";

function listOf<T extends { prev: T | null }>(node: T | null): T[] {
  const out: T[] = [];
  for (let n = node; n; n = n.prev) out.push(n);
  return out.reverse();
}

function warningsFor(ctx: SearchContext, unfilled: UnfilledSlot[], days: PlanDay[], timedOut: boolean): string[] {
  const w: string[] = [];
  const has = (r: UnfilledSlot["reason"]) => unfilled.some((u) => u.reason === r);
  if (has("EMPTY_SLOT_NO_CANDIDATES")) w.push("EMPTY_SLOT_NO_CANDIDATES");
  if (has("NO_COOK_SOURCE")) w.push("NO_COOK_RECIPES_INSUFFICIENT");
  if (has("BUDGET_LIMIT")) w.push("BUDGET_TIGHT_PARTIAL");
  if (has("VARIETY_LIMIT")) w.push("INSUFFICIENT_RECIPE_VARIETY");
  if (unfilled.length > 0 && ctx.index.eligibleCount < ctx.slots.length) w.push("INSUFFICIENT_RECIPES");
  if (ctx.maxCookMin !== null && days.some((d) => d.estimatedCookingMinutes > ctx.maxCookMin!)) {
    w.push("COOKING_TIME_OVER_LIMIT");
  }
  if (timedOut) w.push("SEARCH_TIMEOUT");
  return w;
}

/** Turn the winning beam state into a plan, with an exact full re-price of the final basket. */
export function finalizePlan(
  ctx: SearchContext,
  req: GeneratePlansRequest,
  state: BeamState,
  profile: WeightProfile,
  timedOut: boolean,
  uncoveredDates: Set<string>,
): PlanOption {
  const nodes: MealNode[] = listOf(state.meals);
  const { cookSlots, meals, days, summary } = shapePlan(ctx, state, nodes, uncoveredDates);
  const unfilledSlots: UnfilledSlot[] = listOf<UnfilledNode>(state.unfilled).map((u) => ({
    date: ctx.slots[u.slot]!.date, mealType: ctx.slots[u.slot]!.mealType, reason: u.reason,
  }));

  const demands = computeDemand(cookSlots);
  const pantry = applyPantryOffset({ demand: demands, pantry: req.pantryBatches, slotDate: req.now, revisionId: "search" });
  const basketDemands: Demand[] = pantry.netDemand
    .filter((d) => d.qty > 0)
    .map((d) => ({ ingredientId: d.ingredientId, neededBaseUnits: d.qty, required: true }));
  const basket = priceBasket(basketDemands, ctx.coster.safeCatalog, req.branchId, req.now);
  const budget = evaluateBudget(basket, req.budgetTetri, req.contingencyTetri ?? 0);

  return {
    profile, cookSlots, meals, unfilledSlots, demands, basket, budget,
    days, spans: ctx.layout.spans.map((s) => ({ ...s, dates: [...s.dates] })), summary,
    warnings: warningsFor(ctx, unfilledSlots, days, timedOut),
  };
}
