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
import { QUICK_BREAKFAST_MIN } from "./search-beam";
import { recipeUsesAny } from "./affected";

const MAX_CANDIDATES = 6;
const DAY_MS = 86_400_000;

/** A cooked batch as the planner returns it; the optional fields come from S6.6 plans. */
export interface SwapCookSlot extends CookSlot {
  id?: string;
  /** eating dates this batch feeds; default [date] */
  feeds?: string[];
  /** meal types the batch is eaten as; default [mealType] */
  eatenAs?: MealType[];
  /** "quick" = no-cook or quick breakfast made that day; its replacement must be quick too */
  type?: "fresh" | "quick";
}

export interface SwapRequest {
  /** cook slot id, or legacy "date|mealType" for slots without ids */
  slotKey: string;
  cookSlots: SwapCookSlot[];
  dates: string[];
  mealTypes: MealType[];
  household: Household & { adults: number; children: number; childFactor?: number; hasFridge: boolean };
  recipes: Recipe[];
  context: SuitabilityContext;
  pantryBatches: PantryBatch[];
  catalog: Catalog;
  branchId: string;
  now: Date;
  /** ingredients marked unavailable: any recipe listing one (optional uses included) is never a candidate */
  excludeIngredients?: string[];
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

  return priceCookSlots(slotsResult.cookSlots, req);
}

/** Price cooked batches as they are: each slot's servings already cover every meal it feeds. */
function priceCookSlots(
  cookSlots: CookSlot[],
  req: Pick<SwapRequest, "pantryBatches" | "catalog" | "branchId" | "now">,
): BasketResult {
  const demands = computeDemand(cookSlots);
  const pantryResult = applyPantryOffset({
    demand: demands,
    pantry: req.pantryBatches,
    slotDate: req.now,
    revisionId: "swap-compute",
  });
  const basketDemands: Demand[] = pantryResult.netDemand
    .filter((d) => d.qty > 0)
    .map((d) => ({ ingredientId: d.ingredientId, neededBaseUnits: d.qty, required: true }));
  return priceBasket(basketDemands, req.catalog, req.branchId, req.now);
}

/** The batch the key names: by id first, then by legacy "date|mealType". */
function findTarget(req: SwapRequest): number {
  const byId = req.cookSlots.findIndex((s) => s.id !== undefined && s.id === req.slotKey);
  if (byId >= 0) return byId;
  return req.cookSlots.findIndex((s) => `${s.date}|${s.mealType}` === req.slotKey);
}

/** Can `recipe` stand in for the batch: every meal type, keeps until the last day fed, quick stays quick. */
function fitsBatch(recipe: Recipe, slot: SwapCookSlot): boolean {
  const eatenAs = slot.eatenAs ?? [slot.mealType];
  if (!eatenAs.every((m) => recipe.mealSlots.includes(m))) return false;
  const lastFed = [...(slot.feeds ?? [slot.date])].sort().pop()!;
  const keepDays = Math.round((Date.parse(lastFed) - Date.parse(slot.date)) / DAY_MS);
  if (recipe.fridgeDays < keepDays) return false;
  if (slot.type === "quick") {
    const quickBreakfast = eatenAs.every((m) => m === "breakfast") && recipe.activeMin <= QUICK_BREAKFAST_MIN;
    if (recipe.noCook !== true && !quickBreakfast) return false;
  }
  return true;
}

/**
 * Find 0–6 eligible swap alternatives for one slot.
 * Each candidate carries the full re-priced week basket and the incremental delta.
 * Sorted by deltaTetri ascending (cheapest first), then stable by recipe id.
 */
export function findSwapCandidates(req: SwapRequest): SwapCandidate[] {
  const target = findTarget(req);
  if (target < 0) return [];
  const slot = req.cookSlots[target]!;
  const currentBasket = priceCookSlots(req.cookSlots, req);

  const confirmedIngredientIds = req.pantryBatches
    .filter((b) => b.confirmed && b.qty !== null)
    .map((b) => b.ingredientId);

  const excluded = new Set(req.excludeIngredients ?? []);
  const candidates: SwapCandidate[] = [];

  for (const recipe of req.recipes) {
    if (recipe.id === slot.recipe.id) continue;
    if (excluded.size > 0 && recipeUsesAny(recipe, excluded)) continue;
    if (!fitsBatch(recipe, slot)) continue;

    const result = evaluateRecipe(
      recipe,
      req.household,
      `${slot.date}|${slot.mealType}`,
      req.context,
      { confirmedIngredientIds },
      {},
    );
    if (!result.eligible) continue;

    const swapped = req.cookSlots.map((s, i) => (i === target ? { ...s, recipe } : s));
    const newBasket = priceCookSlots(swapped, req);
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
