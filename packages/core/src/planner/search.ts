import type { Recipe } from "../recipes/schema";
import type { Household, SuitabilityContext, Pantry, BudgetMode, SuitabilityResult } from "../suitability/evaluate";
import { evaluateRecipe } from "../suitability/evaluate";
import type { CookSlot, EatSlot, MealType } from "./slots";
import { expandEatSlots, householdServings, buildCookAndLeftoverSlots } from "./slots";
import type { IngredientDemand } from "./demand";
import { computeDemand } from "./demand";
import type { PantryBatch, PantryOffsetResult } from "./pantry";
import { applyPantryOffset } from "./pantry";
import type { Demand, Catalog, BasketResult } from "../pricing/basket";
import { priceBasket } from "../pricing/basket";
import type { BudgetResult } from "./budget";
import { evaluateBudget } from "./budget";

export type WeightProfile =
  | "LOWEST_CHECKOUT_COST"
  | "LOWEST_COOKING_EFFORT"
  | "MORE_VARIETY";

export interface SearchConfig {
  beamWidth: number;
  maxIterations: number;
}

const DEFAULT_CONFIG: SearchConfig = { beamWidth: 5, maxIterations: 5000 };

export interface PlanOption {
  profile: WeightProfile;
  cookSlots: CookSlot[];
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
  config?: Partial<SearchConfig>;
}

export interface GeneratePlansResult {
  plans: PlanOption[];
  warnings: string[];
}

type Weights = { cost: number; effort: number; variety: number; pantry: number };

const PROFILES: Record<WeightProfile, Weights> = {
  LOWEST_CHECKOUT_COST: { cost: 1.0, effort: 0.0, variety: 0.0, pantry: 0.0 },
  LOWEST_COOKING_EFFORT: { cost: 0.0, effort: 1.0, variety: 0.0, pantry: 0.0 },
  MORE_VARIETY: { cost: 0.0, effort: 0.0, variety: 1.0, pantry: 0.2 },
};

interface Candidate {
  assignments: Map<string, Recipe>;
  score: number;
}

function slotKey(date: string, mealType: MealType): string {
  return `${date}|${mealType}`;
}

function repeatPenalty(assignments: Map<string, Recipe>): number {
  const entries = Array.from(assignments.entries()).sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  let penalty = 0;
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      if (entries[i]![1].id === entries[j]![1].id) {
        const dateA = entries[i]![0].split("|")[0]!;
        const dateB = entries[j]![0].split("|")[0]!;
        const diff = Math.abs(
          (new Date(dateB).getTime() - new Date(dateA).getTime()) / 86400000,
        );
        if (diff <= 4) penalty += 1;
      }
    }
  }
  return penalty;
}

function uniqueRecipeCount(assignments: Map<string, Recipe>): number {
  const ids = new Set<string>();
  for (const r of assignments.values()) ids.add(r.id);
  return ids.size;
}

function totalActiveMin(assignments: Map<string, Recipe>): number {
  let total = 0;
  for (const r of assignments.values()) total += r.activeMin;
  return total;
}

function pantryOverlap(
  assignments: Map<string, Recipe>,
  confirmedIds: Set<string>,
): number {
  let count = 0;
  for (const r of assignments.values()) {
    for (const ing of r.ingredients) {
      if (!ing.optional && confirmedIds.has(ing.ingredientId)) count++;
    }
  }
  return count;
}

function scoreCandidate(
  assignments: Map<string, Recipe>,
  basket: BasketResult,
  confirmedIds: Set<string>,
  weights: Weights,
  maxCostTetri: number,
): number {
  const costNorm =
    maxCostTetri > 0
      ? 1 - (basket.knownSubtotalTetri / maxCostTetri)
      : 0;
  const effortNorm = 1 - Math.min(totalActiveMin(assignments) / 300, 1);
  const varietyNorm =
    uniqueRecipeCount(assignments) / Math.max(assignments.size, 1) -
    repeatPenalty(assignments) * 0.1;
  const pantryNorm = pantryOverlap(assignments, confirmedIds) * 0.1;

  return (
    weights.cost * costNorm +
    weights.effort * effortNorm +
    weights.variety * Math.max(0, varietyNorm) +
    weights.pantry * pantryNorm
  );
}

export function generatePlans(request: GeneratePlansRequest): GeneratePlansResult {
  const config = { ...DEFAULT_CONFIG, ...request.config };
  const warnings: string[] = [];

  const eatSlots = expandEatSlots({
    dates: request.dates,
    mealTypes: request.mealTypes,
    household: request.household,
  });

  const slotKeys = eatSlots.map((s) => slotKey(s.date, s.mealType));

  const eligiblePerSlot = new Map<string, { recipe: Recipe; result: SuitabilityResult }[]>();
  for (const eat of eatSlots) {
    const key = slotKey(eat.date, eat.mealType);
    const eligible: { recipe: Recipe; result: SuitabilityResult }[] = [];
    for (const recipe of request.recipes) {
      if (!recipe.mealSlots.includes(eat.mealType)) continue;
      const result = evaluateRecipe(
        recipe,
        request.household,
        key,
        request.context,
        { confirmedIngredientIds: request.pantryBatches.filter((b) => b.confirmed && b.qty !== null).map((b) => b.ingredientId) },
        {},
      );
      if (result.eligible) {
        eligible.push({ recipe, result });
      }
    }
    eligible.sort((a, b) => b.result.softScore - a.result.softScore || a.recipe.id.localeCompare(b.recipe.id));
    eligiblePerSlot.set(key, eligible);
  }

  // Check feasibility: every slot must have at least one eligible recipe
  for (const key of slotKeys) {
    if ((eligiblePerSlot.get(key) ?? []).length === 0) {
      return {
        plans: [],
        warnings: ["NO_SAFE_FEASIBLE_PLAN"],
      };
    }
  }

  const confirmedIds = new Set(
    request.pantryBatches
      .filter((b) => b.confirmed && b.qty !== null)
      .map((b) => b.ingredientId),
  );

  const profiles: WeightProfile[] = [
    "LOWEST_CHECKOUT_COST",
    "LOWEST_COOKING_EFFORT",
    "MORE_VARIETY",
  ];

  const plans: PlanOption[] = [];

  for (const profile of profiles) {
    const weights = PROFILES[profile];
    const plan = beamSearch(
      slotKeys,
      eligiblePerSlot,
      request,
      weights,
      confirmedIds,
      config,
      warnings,
    );
    if (plan) plans.push({ ...plan, profile, warnings: [...warnings] });
  }

  if (plans.length === 0) {
    return { plans: [], warnings: ["NO_SAFE_FEASIBLE_PLAN"] };
  }

  // Check budget feasibility: if the cheapest plan exceeds budget → BUDGET_NOT_FEASIBLE
  const cheapest = plans.reduce((best, p) => {
    const bTotal = best.basket.knownSubtotalTetri;
    const pTotal = p.basket.knownSubtotalTetri;
    return pTotal < bTotal ? p : best;
  });

  if (
    cheapest.budget.status === "ESTIMATED_OVER_BUDGET" ||
    cheapest.budget.status === "BUDGET_NOT_FEASIBLE"
  ) {
    for (const p of plans) {
      p.budget = {
        ...p.budget,
        status: "BUDGET_NOT_FEASIBLE",
      };
    }
  }

  return { plans, warnings };
}

function beamSearch(
  slotKeys: string[],
  eligiblePerSlot: Map<string, { recipe: Recipe; result: SuitabilityResult }[]>,
  request: GeneratePlansRequest,
  weights: Weights,
  confirmedIds: Set<string>,
  config: SearchConfig,
  _warnings: string[],
): Omit<PlanOption, "profile" | "warnings"> | null {
  let beam: Candidate[] = [{ assignments: new Map(), score: 0 }];
  let iterations = 0;
  let timedOut = false;

  for (const key of slotKeys) {
    const eligible = eligiblePerSlot.get(key) ?? [];
    const nextBeam: Candidate[] = [];

    for (const candidate of beam) {
      for (const { recipe } of eligible) {
        if (iterations >= config.maxIterations) {
          timedOut = true;
          break;
        }
        iterations++;
        const newAssignments = new Map(candidate.assignments);
        newAssignments.set(key, recipe);
        nextBeam.push({ assignments: newAssignments, score: 0 });
      }
      if (timedOut) break;
    }

    if (timedOut && nextBeam.length === 0) break;

    // Score incomplete candidates using a simple heuristic
    for (const c of nextBeam) {
      c.score = heuristicScore(c.assignments, confirmedIds, weights);
    }

    // Stable sort: by score descending, then deterministic tie-break
    nextBeam.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return assignmentKey(a.assignments).localeCompare(assignmentKey(b.assignments));
    });

    beam = nextBeam.slice(0, config.beamWidth);
    if (timedOut) break;
  }

  if (beam.length === 0) return null;

  // Evaluate all complete candidates with real pricing
  let best: Omit<PlanOption, "profile" | "warnings"> | null = null;
  let bestScore = -Infinity;

  // Determine a rough max cost for normalization
  let maxCost = 0;

  const evaluated: { candidate: Candidate; result: Omit<PlanOption, "profile" | "warnings"> }[] = [];

  for (const candidate of beam) {
    if (candidate.assignments.size < slotKeys.length) continue;

    const slotsResult = buildCookAndLeftoverSlots(
      expandEatSlots({
        dates: request.dates,
        mealTypes: request.mealTypes,
        household: request.household,
      }),
      candidate.assignments,
      request.household,
    );

    if ("code" in slotsResult) continue;

    const demands = computeDemand(slotsResult.cookSlots);
    const pantryResult = applyPantryOffset({
      demand: demands,
      pantry: request.pantryBatches,
      slotDate: request.now,
      revisionId: "search",
    });

    const basketDemands: Demand[] = pantryResult.netDemand
      .filter((d) => d.qty > 0)
      .map((d) => ({
        ingredientId: d.ingredientId,
        neededBaseUnits: d.qty,
        required: true,
      }));

    const basket = priceBasket(basketDemands, request.catalog, request.branchId, request.now);
    const budget = evaluateBudget(basket, request.budgetTetri, request.contingencyTetri ?? 0);

    if (basket.knownSubtotalTetri > maxCost) maxCost = basket.knownSubtotalTetri;

    evaluated.push({
      candidate,
      result: { cookSlots: slotsResult.cookSlots, demands, basket, budget },
    });
  }

  for (const { candidate, result } of evaluated) {
    const s = scoreCandidate(candidate.assignments, result.basket, confirmedIds, weights, maxCost);
    if (s > bestScore || (s === bestScore && assignmentKey(candidate.assignments) < assignmentKey(best ? new Map() : candidate.assignments))) {
      bestScore = s;
      best = result;
    }
  }

  if (timedOut && best) {
    _warnings.push("SEARCH_TIMEOUT");
  }

  return best;
}

function heuristicScore(
  assignments: Map<string, Recipe>,
  confirmedIds: Set<string>,
  weights: Weights,
): number {
  let s = 0;
  s -= weights.effort * totalActiveMin(assignments) / 300;
  s += weights.variety * uniqueRecipeCount(assignments) / Math.max(assignments.size, 1);
  s -= weights.variety * repeatPenalty(assignments) * 0.1;
  s += weights.pantry * pantryOverlap(assignments, confirmedIds) * 0.1;
  return s;
}

function assignmentKey(assignments: Map<string, Recipe>): string {
  return Array.from(assignments.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, r]) => `${k}:${r.id}`)
    .join(",");
}
