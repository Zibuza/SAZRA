import type { PlanRequest } from "@sazra/core";
import type { PlanRevision } from "../../store";
import { loadLocalCatalog } from "../../data/catalog";
import { localRecipes } from "../../data/localRecipes";
import type { SwapCookSlot, SwapRequest } from "../../../../../packages/core/src/planner/swap";
import type { Household, Diet } from "../../../../../packages/core/src/suitability/evaluate";
import type { MealType } from "../../../../../packages/core/src/planner/slots";

const DIET_MAP: Record<string, Diet> = { vegetarian: "vegetarian", vegan: "vegan", none: "none" };

const recipesById = new Map(localRecipes.map((r) => [r.id, r]));

export function buildHousehold(req: PlanRequest): SwapRequest["household"] {
  const equipment = (Object.entries(req.kitchen) as [string, boolean][])
    .filter(([, v]) => v)
    .map(([k]) => k);
  const diet: Diet = req.diets.reduce<Diet>((d, s) => DIET_MAP[s] ?? d, "none");
  const household: Household & { adults: number; children: number; hasFridge: boolean } = {
    allergens: req.allergies,
    excludedIngredientIds: req.dislikes.filter((d) => d.level === "never").map((d) => d.ingredientId),
    diet,
    servings: req.adults + req.children * 0.6,
    adults: req.adults,
    children: req.children,
    equipment,
    maxTotalMin: req.maxCookingMinutes,
    cuisinePreferences: req.cuisinePreferences,
    softDislikeIngredientIds: req.dislikes.filter((d) => d.level === "avoid").map((d) => d.ingredientId),
    strictAllergen: req.allergyStrictMode,
    hasFridge: req.kitchen.fridge,
  };
  return household;
}

/** Serialized cook slots joined with their full recipes; slots whose recipe is unknown are dropped. */
export function resolveCookSlots(revision: PlanRevision): SwapCookSlot[] {
  const out: SwapCookSlot[] = [];
  for (const s of revision.cookSlots) {
    const recipe = recipesById.get(s.recipeId);
    if (!recipe) continue;
    out.push({
      id: s.id,
      date: s.date,
      mealType: s.mealType as MealType,
      recipe,
      servings: s.servings,
      feeds: s.feeds,
      eatenAs: s.eatenAs as MealType[] | undefined,
      type: s.type,
    });
  }
  return out;
}

/** The swap request for one slot of the revision, optionally excluding unavailable ingredients. */
export function buildSwapRequest(revision: PlanRevision, slotKey: string, excludeIngredients: string[] = []): SwapRequest {
  const catalogData = loadLocalCatalog(revision.request.branchId);
  return {
    slotKey,
    cookSlots: resolveCookSlots(revision),
    dates: [...new Set(revision.cookSlots.map((s) => s.date))].sort(),
    mealTypes: [...new Set(revision.cookSlots.map((s) => s.mealType))] as MealType[],
    household: buildHousehold(revision.request),
    recipes: catalogData.recipes,
    context: catalogData.context,
    pantryBatches: [],
    catalog: catalogData.catalog,
    branchId: revision.request.branchId,
    now: new Date(),
    excludeIngredients,
  };
}

/** Ingredient ids from `ids` that the recipe lists at all (optional uses included). */
export function unavailableUsedBy(recipeId: string, ids: readonly string[]): string[] {
  const recipe = recipesById.get(recipeId);
  if (!recipe || ids.length === 0) return [];
  const used = new Set(recipe.ingredients.map((i) => i.ingredientId));
  return ids.filter((id) => used.has(id));
}
