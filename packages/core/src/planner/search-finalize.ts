import type { CookSlot } from "./slots";
import { computeDemand } from "./demand";
import { applyPantryOffset } from "./pantry";
import type { Demand } from "../pricing/basket";
import { priceBasket } from "../pricing/basket";
import { evaluateBudget } from "./budget";
import type { GeneratePlansRequest, PlanOption, PlannedMeal, UnfilledSlot, WeightProfile } from "./search-types";
import { MEAL_ORDER } from "./search-types";
import type { SearchContext } from "./search-beam";
import type { BeamState, MealNode, UnfilledNode } from "./search-state";

function listOf<T extends { prev: T | null }>(node: T | null): T[] {
  const out: T[] = [];
  for (let n = node; n; n = n.prev) out.push(n);
  return out.reverse();
}

function warningsFor(ctx: SearchContext, unfilled: UnfilledSlot[], timedOut: boolean): string[] {
  const w: string[] = [];
  const has = (r: UnfilledSlot["reason"]) => unfilled.some((u) => u.reason === r);
  if (has("EMPTY_SLOT_NO_CANDIDATES")) w.push("EMPTY_SLOT_NO_CANDIDATES");
  if (has("NO_COOK_SOURCE")) w.push("NO_COOK_RECIPES_INSUFFICIENT");
  if (has("BUDGET_LIMIT")) w.push("BUDGET_TIGHT_PARTIAL");
  if (has("VARIETY_LIMIT")) w.push("INSUFFICIENT_RECIPE_VARIETY");
  if (unfilled.length > 0 && ctx.index.eligibleCount < ctx.slots.length) w.push("INSUFFICIENT_RECIPES");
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
): PlanOption {
  const nodes: MealNode[] = listOf(state.meals);
  const meals: PlannedMeal[] = nodes.map((n) => {
    const slot = ctx.slots[n.slot]!;
    const b = state.batches[n.batch]!;
    return {
      date: slot.date, mealType: slot.mealType, recipeId: n.r.recipe.id,
      kind: n.leftover ? "leftover" : "cook", cookDate: ctx.dateOf[b.cookDay]!,
    };
  });
  const unfilledSlots: UnfilledSlot[] = listOf<UnfilledNode>(state.unfilled).map((u) => ({
    date: ctx.slots[u.slot]!.date, mealType: ctx.slots[u.slot]!.mealType, reason: u.reason,
  }));

  const cookSlots: CookSlot[] = state.batches
    .map((b) => ({ date: ctx.dateOf[b.cookDay]!, mealType: b.firstMeal, recipe: b.r.recipe, servings: b.servings }))
    .sort((a, b) =>
      a.date < b.date ? -1 : a.date > b.date ? 1
        : MEAL_ORDER.indexOf(a.mealType) - MEAL_ORDER.indexOf(b.mealType) || (a.recipe.id < b.recipe.id ? -1 : 1));

  const demands = computeDemand(cookSlots);
  const pantry = applyPantryOffset({ demand: demands, pantry: req.pantryBatches, slotDate: req.now, revisionId: "search" });
  const basketDemands: Demand[] = pantry.netDemand
    .filter((d) => d.qty > 0)
    .map((d) => ({ ingredientId: d.ingredientId, neededBaseUnits: d.qty, required: true }));
  const basket = priceBasket(basketDemands, ctx.coster.safeCatalog, req.branchId, req.now);
  const budget = evaluateBudget(basket, req.budgetTetri, req.contingencyTetri ?? 0);

  return {
    profile, cookSlots, meals, unfilledSlots, demands, basket, budget,
    warnings: warningsFor(ctx, unfilledSlots, timedOut),
  };
}
