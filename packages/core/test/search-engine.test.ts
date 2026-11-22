import { describe, it, expect } from "vitest";
import { generatePlans } from "../src/planner/search";
import type { PlanOption } from "../src/planner/search";
import { FIXTURES, HOUSEHOLD, WEEK, planRequest, manyRecipes, makeContext } from "./fixtures/plan-fixtures";

const byId = new Map(FIXTURES.map((r) => [r.id, r]));
const dayIdx = (d: string) => WEEK.indexOf(d);
const get = (plans: PlanOption[], p: PlanOption["profile"]) => plans.find((x) => x.profile === p)!;

function counts(plan: PlanOption): Map<string, number> {
  const m = new Map<string, number>();
  for (const meal of plan.meals) m.set(meal.recipeId, (m.get(meal.recipeId) ?? 0) + 1);
  return m;
}

const full = generatePlans(planRequest({ recipes: manyRecipes(30) }));
const dinners = generatePlans(planRequest({ mealTypes: ["dinner"] }));

describe("hard constraints", () => {
  it("T1: no recipe appears more than twice in any option", () => {
    for (const res of [full, dinners]) {
      expect(res.plans).toHaveLength(3);
      for (const plan of res.plans) for (const n of counts(plan).values()) expect(n).toBeLessThanOrEqual(2);
    }
  });

  it("T2: same recipe never on consecutive days (or twice in one day)", () => {
    for (const res of [full, dinners]) {
      for (const plan of res.plans) {
        const days = new Map<string, number[]>();
        for (const m of plan.meals) days.set(m.recipeId, [...(days.get(m.recipeId) ?? []), dayIdx(m.date)]);
        for (const ds of days.values()) {
          const sorted = [...ds].sort((a, b) => a - b);
          for (let i = 1; i < sorted.length; i++) expect(sorted[i]! - sorted[i - 1]!).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it("T3: a breakfast-only recipe never appears in a dinner slot", () => {
    const res = generatePlans(planRequest({ mealTypes: ["breakfast", "dinner"] }));
    for (const plan of res.plans) {
      for (const m of plan.meals) {
        expect(byId.get(m.recipeId)!.mealSlots).toContain(m.mealType);
        if (m.recipeId === "bf_mchadi" || m.recipeId === "bf_eggs") expect(m.mealType).toBe("breakfast");
      }
    }
  });
});

describe("three options differ", () => {
  it("T4: More Variety has more distinct recipes than Cheapest", () => {
    const v = get(dinners.plans, "MORE_VARIETY");
    const c = get(dinners.plans, "LOWEST_CHECKOUT_COST");
    expect(counts(v).size).toBeGreaterThan(counts(c).size);
  });

  it("T5: Cheapest total <= Easiest total", () => {
    for (const res of [full, dinners]) {
      const c = get(res.plans, "LOWEST_CHECKOUT_COST");
      const e = get(res.plans, "LOWEST_COOKING_EFFORT");
      expect(c.meals.length).toBeGreaterThanOrEqual(e.meals.length);
      expect(c.basket.knownSubtotalTetri).toBeLessThanOrEqual(e.basket.knownSubtotalTetri);
    }
  });

  it("T6: More Variety never repeats a recipe", () => {
    for (const res of [full, dinners]) {
      const v = get(res.plans, "MORE_VARIETY");
      expect(counts(v).size).toBe(v.meals.length);
      expect(v.meals.length).toBeGreaterThan(0);
    }
  });

  it("Easiest uses at least 5 distinct recipes and less active time than Variety", () => {
    const e = get(dinners.plans, "LOWEST_COOKING_EFFORT");
    const v = get(dinners.plans, "MORE_VARIETY");
    expect(counts(e).size).toBeGreaterThanOrEqual(5);
    const mins = (p: PlanOption) => p.cookSlots.reduce((s, c) => s + c.recipe.activeMin, 0);
    expect(mins(e)).toBeLessThan(mins(v));
  });
});

describe("edge cases", () => {
  it("T7: 3 eligible recipes, 7 dinners -> 6 filled + INSUFFICIENT_RECIPE_VARIETY", () => {
    const three = FIXTURES.filter((r) => r.id.startsWith("ld_"));
    const res = generatePlans(planRequest({ recipes: three, mealTypes: ["dinner"] }));
    const c = get(res.plans, "LOWEST_CHECKOUT_COST");
    expect(c.meals).toHaveLength(6);
    expect(c.unfilledSlots).toHaveLength(1);
    expect(c.warnings).toContain("INSUFFICIENT_RECIPE_VARIETY");
    expect(c.warnings).toContain("INSUFFICIENT_RECIPES");
  });

  it("T8: all recipes blocked by allergen -> NO_SAFE_FEASIBLE_PLAN with reason counts", () => {
    const withWalnut = FIXTURES.map((r) => ({
      ...r,
      ingredients: [...r.ingredients, { ingredientId: "walnut", qty: 20, unit: "g" as const, optional: true, component: "garnish" as const }],
    }));
    const res = generatePlans(planRequest({
      recipes: withWalnut, household: { ...HOUSEHOLD, allergens: ["walnut"], equipment: ["stovetop"] },
    }));
    expect(res.plans).toHaveLength(0);
    expect(res.warnings).toContain("NO_SAFE_FEASIBLE_PLAN");
    expect(res.failureReasons[0]).toEqual({ code: "EXCLUDED_ALLERGEN_WALNUT", count: 10 });
    expect(res.failureReasons[1]).toEqual({ code: "MISSING_APPLIANCE_OVEN", count: 1 });
    expect(res.failureReasons.length).toBeLessThanOrEqual(3);
  });

  it("T9: dinners only -> 7 filled dinner slots, no crash", () => {
    for (const plan of dinners.plans) {
      expect(plan.meals.length + plan.unfilledSlots.length).toBe(7);
      expect(plan.meals).toHaveLength(7);
      expect(plan.meals.every((m) => m.mealType === "dinner")).toBe(true);
    }
  });

  it("T10: same input run twice produces identical output", () => {
    const req = planRequest({ recipes: manyRecipes(30) });
    expect(JSON.stringify(generatePlans(req))).toBe(JSON.stringify(generatePlans(req)));
  });

  it("T12: impossibly low budget -> BUDGET_NOT_FEASIBLE with the cheapest found total", () => {
    const soft = generatePlans(planRequest({ mealTypes: ["dinner"], budgetTetri: 50 }));
    expect(soft.plans.length).toBe(3);
    for (const p of soft.plans) expect(p.budget.status).toBe("BUDGET_NOT_FEASIBLE");
    const cheapest = Math.min(...soft.plans.filter((p) => p.meals.length === 7).map((p) => p.basket.knownSubtotalTetri));
    expect(soft.cheapestTotalTetri).toBe(cheapest);
    expect(soft.cheapestTotalTetri).toBeGreaterThan(50);

    const strict = generatePlans(planRequest({ mealTypes: ["dinner"], budgetTetri: 50, budgetMode: "strict" }));
    expect(strict.plans).toHaveLength(0);
    expect(strict.warnings).toContain("BUDGET_NOT_FEASIBLE");
    expect(strict.cheapestTotalTetri).toBe(cheapest);
  });

  it("strict tight budget -> partial plan under budget with BUDGET_TIGHT_PARTIAL", () => {
    const res = generatePlans(planRequest({ mealTypes: ["dinner"], budgetTetri: 15_00, budgetMode: "strict" }));
    expect(res.plans.length).toBeGreaterThan(0);
    for (const p of res.plans) {
      expect(p.basket.completeTotalTetri!).toBeLessThanOrEqual(15_00);
      expect(p.meals.length).toBeGreaterThan(0);
      expect(p.meals.length).toBeLessThan(7);
      expect(p.warnings).toContain("BUDGET_TIGHT_PARTIAL");
    }
  });

  it("zero cooking days: only no-cook recipes, else NO_COOK_RECIPES_INSUFFICIENT", () => {
    const res = generatePlans(planRequest({ mealTypes: ["dinner"], cookingDates: [] }));
    const c = get(res.plans, "LOWEST_CHECKOUT_COST");
    expect(c.meals.every((m) => byId.get(m.recipeId)!.noCook === true)).toBe(true);
    expect(c.meals).toHaveLength(2);
    expect(c.warnings).toContain("NO_COOK_RECIPES_INSUFFICIENT");
  });

  it("cooking Mon+Thu, eating 7 days: every meal is cooked on a cooking day within fridgeDays", () => {
    const cookingDates = [WEEK[0]!, WEEK[3]!];
    const res = generatePlans(planRequest({ mealTypes: ["dinner"], cookingDates }));
    for (const plan of res.plans) {
      expect(plan.meals).toHaveLength(7);
      for (const m of plan.meals) {
        const r = byId.get(m.recipeId)!;
        if (!r.noCook) expect(cookingDates).toContain(m.cookDate);
        expect(dayIdx(m.date) - dayIdx(m.cookDate)).toBeLessThanOrEqual(r.fridgeDays);
        expect(m.cookDate <= m.date).toBe(true);
      }
      const served = plan.cookSlots.reduce((s, c) => s + c.servings, 0);
      expect(served).toBe(plan.meals.length * 2);
    }
  });

  it("missing meal type candidates -> EMPTY_SLOT_NO_CANDIDATES with slot info", () => {
    const dinnerOnly = FIXTURES.filter((r) => r.id.startsWith("dn_"));
    const res = generatePlans(planRequest({ recipes: dinnerOnly, mealTypes: ["breakfast", "dinner"] }));
    const c = get(res.plans, "LOWEST_CHECKOUT_COST");
    expect(c.warnings).toContain("EMPTY_SLOT_NO_CANDIDATES");
    const empty = c.unfilledSlots.filter((s) => s.reason === "EMPTY_SLOT_NO_CANDIDATES");
    expect(empty).toHaveLength(7);
    expect(empty.every((s) => s.mealType === "breakfast")).toBe(true);
  });

  it("unsafe SKU is never priced: allergen-bearing pack is skipped", () => {
    const ctx = makeContext();
    const rice = ctx.skusByIngredient.get("rice")!.map((s) => (s.id === "sku-rice1k" ? { ...s, allergens: ["sesame"] } : s));
    ctx.skusByIngredient.set("rice", rice);
    const req = planRequest({ mealTypes: ["dinner"], context: ctx, household: { ...HOUSEHOLD, allergens: ["sesame"] } });
    req.catalog = { ...req.catalog, skus: req.catalog.skus.map((s) => (s.id === "sku-rice1k" ? { ...s, allergens: ["sesame"] } : s)) };
    for (const p of generatePlans(req).plans) {
      expect(p.basket.lines.some((l) => l.skuId === "sku-rice1k")).toBe(false);
    }
  });
});

describe("performance", () => {
  it("T11: 30 recipes x 21 slots, all 3 options in under 3 seconds", () => {
    const t0 = performance.now();
    const res = generatePlans(planRequest({ recipes: manyRecipes(30) }));
    expect(performance.now() - t0).toBeLessThan(3000);
    expect(res.plans).toHaveLength(3);
    expect(res.warnings).not.toContain("SEARCH_TIMEOUT");
  });

  it("150 recipes x 21 slots in under 5 seconds", () => {
    const t0 = performance.now();
    const res = generatePlans(planRequest({ recipes: manyRecipes(150) }));
    expect(performance.now() - t0).toBeLessThan(5000);
    expect(res.plans).toHaveLength(3);
  });

  it("iteration cap -> SEARCH_TIMEOUT but still a complete plan", () => {
    const res = generatePlans(planRequest({ mealTypes: ["dinner"], config: { maxIterations: 30 } }));
    for (const p of res.plans) {
      expect(p.warnings).toContain("SEARCH_TIMEOUT");
      expect(p.meals).toHaveLength(7);
    }
  });
});
