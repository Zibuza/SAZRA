import type { Recipe, RecipeIngredient } from "../recipes/schema";
import { evaluateRecipe } from "../suitability/evaluate";
import type { SuitabilityContext } from "../suitability/evaluate";
import type { MealType } from "./slots";
import type { FailureReason, GeneratePlansRequest } from "./search-types";

/** Pre-computed, search-ready view of one eligible recipe. Built once per request. */
export interface RecipeInfo {
  idx: number;
  recipe: Recipe;
  protein: string;
  /** active time > 45 min */
  hard: boolean;
  softScore: number;
  /** +1 in season, -1 tagged but out of season, 0 untagged */
  seasonFit: number;
  noCook: boolean;
  portable: boolean;
  /** mandatory ingredients: ingredient index and base-unit qty per serving */
  ings: { ing: number; perServing: number }[];
}

export interface RecipeIndex {
  /** eligible recipes per requested meal type, ordered by id */
  byMeal: Map<MealType, RecipeInfo[]>;
  /** distinct eligible recipes for the requested meal types */
  eligibleCount: number;
  recipeCount: number;
  ingredientIds: string[];
  failureReasons: FailureReason[];
}

const SEASON_BY_MONTH = [
  "winter", "winter", "spring", "spring", "spring", "summer",
  "summer", "summer", "autumn", "autumn", "autumn", "winter",
] as const;

function baseQty(ri: RecipeIngredient): number {
  return ri.unit === "kg" || ri.unit === "L" ? ri.qty * 1000 : ri.qty;
}

function deriveProtein(recipe: Recipe, context: SuitabilityContext): string {
  if (recipe.protein) return recipe.protein;
  const cats = new Set(recipe.ingredients.map((i) => context.ingredients.get(i.ingredientId)?.category));
  for (const c of ["fish", "meat", "legume", "dairy"] as const) {
    if (cats.has(c)) return c === "legume" ? "legumes" : c;
  }
  return "none";
}

export function buildRecipeIndex(req: GeneratePlansRequest): RecipeIndex {
  const strict = req.budgetMode === "strict";
  const pantry = {
    confirmedIngredientIds: req.pantryBatches
      .filter((b) => b.confirmed && b.qty !== null && b.expiresAt > req.now)
      .map((b) => b.ingredientId),
  };
  const season = SEASON_BY_MONTH[req.now.getUTCMonth()]!;
  const wanted = new Set<string>(req.mealTypes);
  const byMeal = new Map<MealType, RecipeInfo[]>(req.mealTypes.map((m) => [m, []]));
  const ingIndex = new Map<string, number>();
  const ingredientIds: string[] = [];
  const failures = new Map<string, number>();
  let recipeCount = 0;
  let eligibleCount = 0;

  const sorted = [...req.recipes].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const recipe of sorted) {
    // suitability evaluated exactly once per recipe; slot is not a gate in MVP-0
    const res = evaluateRecipe(recipe, req.household, "week", req.context, pantry, { strictVerified: strict });
    if (!res.eligible) {
      for (const code of res.hardFailures) failures.set(code, (failures.get(code) ?? 0) + 1);
      continue;
    }
    const slots = recipe.mealSlots.filter((m) => wanted.has(m)) as MealType[];
    if (slots.length === 0) continue;

    const ings: RecipeInfo["ings"] = [];
    for (const ri of recipe.ingredients) {
      if (ri.optional) continue;
      let ing = ingIndex.get(ri.ingredientId);
      if (ing === undefined) {
        ing = ingredientIds.length;
        ingIndex.set(ri.ingredientId, ing);
        ingredientIds.push(ri.ingredientId);
      }
      ings.push({ ing, perServing: baseQty(ri) / recipe.baseServings });
    }
    const info: RecipeInfo = {
      idx: recipeCount++,
      recipe,
      protein: deriveProtein(recipe, req.context),
      hard: recipe.activeMin > 45,
      softScore: res.softScore,
      seasonFit: !recipe.seasons?.length ? 0 : recipe.seasons.includes(season) ? 1 : -1,
      noCook: recipe.noCook === true,
      portable: recipe.portable === true,
      ings,
    };
    eligibleCount++;
    for (const m of slots) byMeal.get(m)!.push(info);
  }

  const failureReasons = [...failures.entries()]
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => b.count - a.count || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0))
    .slice(0, 3);

  return { byMeal, eligibleCount, recipeCount, ingredientIds, failureReasons };
}
