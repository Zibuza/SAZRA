import type { Recipe } from "../recipes/schema";
import type { Household, SuitabilityContext } from "../suitability/evaluate";
import { evaluateRecipe } from "../suitability/evaluate";
import type { MealType, CookSlot } from "./slots";
import { expandEatSlots, buildCookAndLeftoverSlots } from "./slots";
import { computeDemand } from "./demand";
import type { PantryBatch } from "./pantry";
import { applyPantryOffset } from "./pantry";
import type { Demand, Catalog, BasketResult } from "../pricing/basket";
import { priceBasket } from "../pricing/basket";

const MAX_CANDIDATES = 6;

export interface SwapRequest {
  slotKey: string; // "date|mealType"
  cookSlots: CookSlot[];
  dates: string[];
  mealTypes: MealType[];
  household: Household & { adults: number; children: number; childFactor?: number; hasFridge: boolean };
  recipes: Recipe[];
  context: SuitabilityContext;
  pantryBatches: PantryBatch[];
  catalog: Catalog;
  branchId: string;
  now: Date;
}

export interface SwapCandidate {
  recipe: Recipe;
  basket: BasketResult;
  /** new knownSubtotalTetri minus current knownSubtotalTetri; negative = cheaper */
  deltaTetri: number;
}

/** Re-price the full week with the given assignment map. */
export function computePlanBasket(
  assignments: Map<string, Recipe>,
  req: Pick<SwapRequest, "dates" | "mealTypes" | "household" | "pantryBatches" | "catalog" | "branchId" | "now">,
): BasketResult {
  const eatSlots = expandEatSlots({
    dates: req.dates,
    mealTypes: req.mealTypes,
    household: req.household,
  });

  const slotsResult = buildCookAndLeftoverSlots(eatSlots, assignments, req.household);

  if ("code" in slotsResult) {
    return {
      lines: [],
      knownSubtotalTetri: 0,
      completeTotalTetri: null,
      foodSubtotalTetri: null,
      coverage: { pricedLines: 0, requiredLines: 0 },
    };
  }

  const demands = computeDemand(slotsResult.cookSlots);
  const pantryResult = applyPantryOffset({
    demand: demands,
    pantry: req.pantryBatches,
    slotDate: req.now,
    revisionId: "swap-compute",
  });

  const basketDemands: Demand[] = pantryResult.netDemand
    .filter((d) => d.qty > 0)
    .map((d) => ({
      ingredientId: d.ingredientId,
      neededBaseUnits: d.qty,
      required: true,
    }));

  return priceBasket(basketDemands, req.catalog, req.branchId, req.now);
}

/**
 * Find 0–6 eligible swap alternatives for one slot.
 * Each candidate carries the full re-priced week basket and the incremental delta.
 * Sorted by deltaTetri ascending (cheapest first), then stable by recipe id.
 */
export function findSwapCandidates(req: SwapRequest): SwapCandidate[] {
  const parts = req.slotKey.split("|");
  const mealType = parts[1] as MealType;

  const currentAssignments = new Map<string, Recipe>();
  for (const slot of req.cookSlots) {
    currentAssignments.set(`${slot.date}|${slot.mealType}`, slot.recipe);
  }

  const currentRecipeId = currentAssignments.get(req.slotKey)?.id;
  const currentBasket = computePlanBasket(currentAssignments, req);

  const confirmedIngredientIds = req.pantryBatches
    .filter((b) => b.confirmed && b.qty !== null)
    .map((b) => b.ingredientId);

  const candidates: SwapCandidate[] = [];

  for (const recipe of req.recipes) {
    if (recipe.id === currentRecipeId) continue;
    if (!recipe.mealSlots.includes(mealType)) continue;

    const result = evaluateRecipe(
      recipe,
      req.household,
      req.slotKey,
      req.context,
      { confirmedIngredientIds },
      {},
    );
    if (!result.eligible) continue;

    const newAssignments = new Map(currentAssignments);
    newAssignments.set(req.slotKey, recipe);
    const newBasket = computePlanBasket(newAssignments, req);
    const deltaTetri = newBasket.knownSubtotalTetri - currentBasket.knownSubtotalTetri;
    candidates.push({ recipe, basket: newBasket, deltaTetri });
  }

  candidates.sort((a, b) =>
    a.deltaTetri !== b.deltaTetri
      ? a.deltaTetri - b.deltaTetri
      : a.recipe.id.localeCompare(b.recipe.id),
  );

  return candidates.slice(0, MAX_CANDIDATES);
}
