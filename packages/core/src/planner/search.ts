import { householdServings } from "./slots";
import { fitsBudget } from "./budget";
import { buildRecipeIndex } from "./search-index";
import { PackCoster } from "./search-cost";
import { PROFILES } from "./search-score";
import { runBeam } from "./search-beam";
import type { SearchContext, SearchSlot } from "./search-beam";
import { finalizePlan } from "./search-finalize";
import type { GeneratePlansRequest, GeneratePlansResult, PlanOption, WeightProfile } from "./search-types";
import { DEFAULT_CONFIG, MEAL_ORDER } from "./search-types";

export type {
  WeightProfile, SearchConfig, PlanOption, PlannedMeal, UnfilledSlot, UnfilledReason,
  GeneratePlansRequest, GeneratePlansResult, FailureReason,
} from "./search-types";

const PROFILE_ORDER: WeightProfile[] = ["LOWEST_CHECKOUT_COST", "LOWEST_COOKING_EFFORT", "MORE_VARIETY"];
const DAY_MS = 86_400_000;

function buildContext(req: GeneratePlansRequest, index: ReturnType<typeof buildRecipeIndex>): SearchContext {
  const dates = [...new Set(req.dates)].sort();
  const cooking = req.cookingDates ?? dates;
  const all = [...dates, ...cooking].sort();
  const base = Date.parse(all[0]!);
  const offset = (d: string) => Math.round((Date.parse(d) - base) / DAY_MS);
  const days = offset(all[all.length - 1]!) + 1;
  const dateOf = Array.from({ length: days }, (_, i) => new Date(base + i * DAY_MS).toISOString().slice(0, 10));

  const isCookDay = new Array<boolean>(days).fill(false);
  for (const d of cooking) isCookDay[offset(d)] = true;
  const lastCookBefore: number[] = [];
  let last = -1;
  for (let d = 0; d < days; d++) {
    lastCookBefore.push(last);
    if (isCookDay[d]) last = d;
  }

  const mealTypes = MEAL_ORDER.filter((m) => req.mealTypes.includes(m));
  const slots: SearchSlot[] = dates.flatMap((date) => mealTypes.map((mealType) => ({ day: offset(date), date, mealType })));
  const strict = req.budgetMode === "strict";
  return {
    slots, days, dateOf, index,
    coster: new PackCoster(req, index.ingredientIds),
    isCookDay, lastCookBefore,
    hasFridge: req.household.hasFridge,
    leftovers: req.leftovers ?? req.household.hasFridge,
    ceiling: strict ? req.budgetTetri - (req.contingencyTetri ?? 0) : null,
    servings: householdServings(req.household),
    portableLunch: req.portableLunch === true,
    config: { ...DEFAULT_CONFIG, ...req.config },
  };
}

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
    return { plans: [], warnings: ["NO_SAFE_FEASIBLE_PLAN"], failureReasons, cheapestTotalTetri: null };
  }
  const ctx = buildContext(req, index);
  const contingency = req.contingencyTetri ?? 0;

  const all = PROFILE_ORDER.map((profile) => {
    const { state, timedOut } = runBeam(ctx, PROFILES[profile]);
    return finalizePlan(ctx, req, state, profile, timedOut);
  });
  // strict ceiling is absolute: the exact re-price must also fit, or the option is dropped
  const plans = all.filter(
    (p) => p.meals.length > 0 && (ctx.ceiling === null || fitsBudget(p.basket.completeTotalTetri, req.budgetTetri, contingency)),
  );
  const warnings: string[] = [];
  if (all.some((p) => p.warnings.includes("SEARCH_TIMEOUT"))) warnings.push("SEARCH_TIMEOUT");

  if (plans.length === 0) {
    if (ctx.ceiling !== null) {
      const soft = generatePlans({ ...req, budgetMode: "soft" });
      return { plans: [], warnings: [...warnings, "BUDGET_NOT_FEASIBLE"], failureReasons, cheapestTotalTetri: soft.cheapestTotalTetri };
    }
    const reasons = [...new Set(all.flatMap((p) => p.warnings))];
    return { plans: [], warnings: [...reasons, "NO_SAFE_FEASIBLE_PLAN"], failureReasons, cheapestTotalTetri: null };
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
  return { plans, warnings, failureReasons, cheapestTotalTetri: cheapest.basket.knownSubtotalTetri };
}
