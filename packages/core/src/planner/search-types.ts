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

/** fresh = cooked on a cooking day and eaten that day; quick = no-cook or quick breakfast made that day;
 * leftover = eaten on a later day than it was cooked */
export type MealSlotType = "fresh" | "leftover" | "quick";

/** One eaten meal. kind "cook" = first time the batch is eaten, "leftover" = reheated later. */
export interface PlannedMeal {
  date: string;
  mealType: MealType;
  recipeId: string;
  kind: "cook" | "leftover";
  type: MealSlotType;
  /** date the batch was cooked (or assembled, for no-cook recipes) */
  cookDate: string;
  /** the cook slot this meal is eaten from */
  cookSlotId: string;
  /** set for leftovers only: the cooking slot the food was prepared in */
  sourceCookSlotId?: string;
  /** servings the source batch is cooked at (servings per meal x meals it feeds) */
  scaledServings: number;
}

/** One cooked batch: date = cook date, servings = all meals it feeds */
export interface PlanCookSlot extends CookSlot {
  id: string;
  type: "fresh" | "quick";
  /** eating dates this batch feeds */
  feeds: string[];
}

export interface CookingSpan {
  cookDate: string;
  /** eating dates fed by this cooking day, cooking day first */
  dates: string[];
  days: number;
}

export interface PlanDay {
  date: string;
  isCookingDay: boolean;
  /** active minutes of every batch cooked or assembled this day; leftovers add 0 */
  estimatedCookingMinutes: number;
  /** comma-joined eating dates this cooking day feeds; "" on other days */
  spans: string;
  /** eating day outside the fridge-reach of its cooking day: show an empty/"no meal" state, never silently blank */
  uncovered: boolean;
  /** one entry per requested meal on an eating day ([] on cook-only days), so an empty slot is never silently blank */
  slotStatus: SlotStatus[];
}

/** PLANNED: has a meal. UNCOVERED: empty because the day is out of fridge reach. UNFILLED: empty for another reason. */
export interface SlotStatus {
  mealType: MealType;
  status: "PLANNED" | "UNCOVERED" | "UNFILLED";
}

export interface PlanSummary {
  totalCookingDays: number;
  totalCookingMinutes: number;
  /** minutes / 60, one decimal */
  totalCookingHours: number;
  avgCookingMinutesPerCookingDay: number;
  distinctRecipes: number;
}

export interface PlanNote {
  code: string;
  message: string;
  cookDate?: string;
  dates?: string[];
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
  cookSlots: PlanCookSlot[];
  meals: PlannedMeal[];
  days: PlanDay[];
  spans: CookingSpan[];
  summary: PlanSummary;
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
  /** allow reheated leftovers; always off without a fridge. Default true */
  leftovers?: boolean;
  /** soft limit on active cooking minutes per cooking day (not per meal) */
  maxCookMinutesPerDay?: number;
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

/** An eating day the selected cooking days cannot feed: no recipe keeps long enough to bridge the gap. */
export interface UncoveredDay {
  date: string;
  /** the cooking day that would feed this date */
  cookDate: string;
  /** calendar days between cookDate and date */
  gap: number;
  /** plain explanation of why the day cannot be covered */
  reason: string;
}

export interface GeneratePlansResult {
  plans: PlanOption[];
  warnings: string[];
  /** top 3 hard-failure codes across ineligible recipes */
  failureReasons: FailureReason[];
  /** cheapest complete-as-possible basket found (known subtotal), null when no plan */
  cheapestTotalTetri: number | null;
  /** explanations for cooking-rhythm warnings */
  notes: PlanNote[];
  /** eating days the chosen cooking days cannot feed; empty when every day is covered */
  uncoveredDays: UncoveredDay[];
}

export const MEAL_ORDER: MealType[] = ["breakfast", "lunch", "dinner", "snack"];
