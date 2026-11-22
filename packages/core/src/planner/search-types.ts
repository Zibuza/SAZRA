import type { Recipe } from "../recipes/schema";
import type { Household, SuitabilityContext } from "../suitability/evaluate";
import type { CookSlot, MealType } from "./slots";
import type { IngredientDemand } from "./demand";
import type { PantryBatch } from "./pantry";
import type { Catalog, BasketResult } from "../pricing/basket";
import type { BudgetResult } from "./budget";

export type WeightProfile =
  | "LOWEST_CHECKOUT_COST"
  | "LOWEST_COOKING_EFFORT"
  | "MORE_VARIETY";

export interface SearchConfig {
  beamWidth: number;
  /** deterministic cap on evaluated moves per option; past it the search finishes greedily */
  maxIterations: number;
  /** wall-clock safety net per option, ms */
  timeBudgetMs: number;
}

export const DEFAULT_CONFIG: SearchConfig = { beamWidth: 8, maxIterations: 200_000, timeBudgetMs: 1200 };

/** One eaten meal. kind "cook" = first time the batch is eaten, "leftover" = reheated later. */
export interface PlannedMeal {
  date: string;
  mealType: MealType;
  recipeId: string;
  kind: "cook" | "leftover";
  /** date the batch was cooked (or assembled, for no-cook recipes) */
  cookDate: string;
}

export type UnfilledReason =
  | "EMPTY_SLOT_NO_CANDIDATES"
  | "NO_COOK_SOURCE"
  | "BUDGET_LIMIT"
  | "VARIETY_LIMIT";

export interface UnfilledSlot {
  date: string;
  mealType: MealType;
  reason: UnfilledReason;
}

export interface PlanOption {
  profile: WeightProfile;
  /** one per cooked batch: date = cook date, servings = all meals it feeds */
  cookSlots: CookSlot[];
  meals: PlannedMeal[];
  unfilledSlots: UnfilledSlot[];
  demands: IngredientDemand[];
  basket: BasketResult;
  budget: BudgetResult;
  warnings: string[];
}

export interface GeneratePlansRequest {
  dates: string[];
  mealTypes: MealType[];
  household: Household & { adults: number; children: number; childFactor?: number; hasFridge: boolean };
  recipes: Recipe[];
  context: SuitabilityContext;
  pantryBatches: PantryBatch[];
  catalog: Catalog;
  branchId: string;
  now: Date;
  budgetTetri: number;
  contingencyTetri?: number;
  /** days the household cooks; default = every date */
  cookingDates?: string[];
  /** allow reheated leftovers; default = household.hasFridge */
  leftovers?: boolean;
  /** "strict": budget - contingency is an absolute ceiling during search. Default "soft". */
  budgetMode?: "soft" | "strict";
  /** prefer portable recipes at lunch */
  portableLunch?: boolean;
  config?: Partial<SearchConfig>;
}

export interface FailureReason {
  code: string;
  count: number;
}

export interface GeneratePlansResult {
  plans: PlanOption[];
  warnings: string[];
  /** top 3 hard-failure codes across ineligible recipes */
  failureReasons: FailureReason[];
  /** cheapest complete-as-possible basket found (known subtotal), null when no plan */
  cheapestTotalTetri: number | null;
}

export const MEAL_ORDER: MealType[] = ["breakfast", "lunch", "dinner", "snack"];
