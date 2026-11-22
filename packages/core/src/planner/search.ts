import { fitsBudget } from "./budget";
import { buildRecipeIndex } from "./search-index";
import { PROFILES } from "./search-score";
import { runBeam } from "./search-beam";
import { buildContext } from "./search-context";
import { spanNotes, uncoveredDays } from "./search-spans";
import { finalizePlan } from "./search-finalize";
import type { GeneratePlansRequest, GeneratePlansResult, PlanOption, WeightProfile } from "./search-types";

export type {
  WeightProfile, SearchConfig, PlanOption, PlannedMeal, UnfilledSlot, UnfilledReason,
  GeneratePlansRequest, GeneratePlansResult, FailureReason,
  MealSlotType, PlanCookSlot, CookingSpan, PlanDay, PlanSummary, PlanNote, UncoveredDay, SlotStatus,
} from "./search-types";

const PROFILE_ORDER: WeightProfile[] = ["LOWEST_CHECKOUT_COST", "LOWEST_COOKING_EFFORT", "MORE_VARIETY"];

/** most meals first, then a fully priced basket, then the lowest known subtotal */
function better(a: PlanOption, b: PlanOption): boolean {
  if (a.meals.length !== b.meals.length) return a.meals.length > b.meals.length;
  const an = a.basket.completeTotalTetri === null;
  const bn = b.basket.completeTotalTetri === null;
  if (an !== bn) return bn;
  return a.basket.knownSubtotalTetri < b.basket.knownSubtotalTetri;
}

export function generatePlans(req: GeneratePlansRequest): GeneratePlansResult {
  const index = buildRecipeIndex(req);
  const failureReasons = index.failureReasons;
  if (index.eligibleCount === 0) {
    return { plans: [], warnings: ["NO_SAFE_FEASIBLE_PLAN"], failureReasons, cheapestTotalTetri: null, notes: [], uncoveredDays: [] };
  }
  const ctx = buildContext(req, index);
  const notes = spanNotes(ctx.layout, index, ctx.storage, req.household.hasFridge);
  const uncovered = uncoveredDays(ctx.layout, index, ctx.storage);
  const uncoveredSet = new Set(uncovered.map((u) => u.date));
  const contingency = req.contingencyTetri ?? 0;

  const all = PROFILE_ORDER.map((profile) => {
    const { state, timedOut } = runBeam(ctx, PROFILES[profile]);
    return finalizePlan(ctx, req, state, profile, timedOut, uncoveredSet);
  });
  // strict ceiling is absolute: the exact re-price must also fit, or the option is dropped
  const plans = all.filter(
    (p) => p.meals.length > 0 && (ctx.ceiling === null || fitsBudget(p.basket.completeTotalTetri, req.budgetTetri, contingency)),
  );
  const warnings: string[] = notes.map((n) => n.code);
  if (all.some((p) => p.warnings.includes("SEARCH_TIMEOUT"))) warnings.push("SEARCH_TIMEOUT");

  if (plans.length === 0) {
    if (ctx.ceiling !== null) {
      const soft = generatePlans({ ...req, budgetMode: "soft" });
      return { plans: [], warnings: [...warnings, "BUDGET_NOT_FEASIBLE"], failureReasons, cheapestTotalTetri: soft.cheapestTotalTetri, notes, uncoveredDays: uncovered };
    }
    const reasons = [...new Set(all.flatMap((p) => p.warnings))];
    return { plans: [], warnings: [...warnings, ...reasons, "NO_SAFE_FEASIBLE_PLAN"], failureReasons, cheapestTotalTetri: null, notes, uncoveredDays: uncovered };
  }

  // the cheapest option adopts any cheaper equally-filled plan another profile found
  const costIdx = plans.findIndex((p) => p.profile === "LOWEST_CHECKOUT_COST");
  if (costIdx >= 0) {
    let best = plans[costIdx]!;
    for (const p of plans) if (better(p, best)) best = p;
    if (best !== plans[costIdx]) plans[costIdx] = { ...best, profile: "LOWEST_CHECKOUT_COST" };
  }
  let cheapest = plans[0]!;
  for (const p of plans) if (better(p, cheapest)) cheapest = p;

  if (cheapest.budget.status === "ESTIMATED_OVER_BUDGET") {
    warnings.push("BUDGET_NOT_FEASIBLE");
    for (const p of plans) p.budget = { ...p.budget, status: "BUDGET_NOT_FEASIBLE" };
  }
  return { plans, warnings, failureReasons, cheapestTotalTetri: cheapest.basket.knownSubtotalTetri, notes, uncoveredDays: uncovered };
}
