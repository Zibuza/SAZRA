import { describe, it, expect } from "vitest";
import { generatePlans } from "../src/planner/search";
import type { GeneratePlansRequest } from "../src/planner/search";
import type { Recipe } from "../src/recipes/schema";
import type { Sku, Offer } from "../src/types";
import type { SuitabilityContext, Household } from "../src/suitability/evaluate";

// --- 8 small test recipes ---

function recipe(id: string, overrides: Partial<Recipe> = {}): Recipe {
  return {
    id,
    slug: id,
    revision: 1,
    status: "PUBLISHED",
    title_ka: id,
    title_en: id,
    cuisine: "georgian",
    dishType: "main",
    mealSlots: ["dinner"],
    baseServings: 4,
    activeMin: 20,
    totalMin: 40,
    equipment: { required: [] },
    ingredients: [
      { ingredientId: "rice", qty: 400, unit: "g", optional: false, component: "main" },
    ],
    steps: [{ n: 1, text_ka: "step", text_en: "step", ingredientRefs: [] }],
    declaredAllergens: [],
    dietTags: [],
    fridgeDays: 3,
    reheat: true,
    source: "test",
    license: "test",
    reviewedBy: "test",
    reviewedAt: "2024-01-01",
    ...overrides,
  };
}

const R1 = recipe("r1", {
  ingredients: [{ ingredientId: "rice", qty: 400, unit: "g", optional: false, component: "main" }],
  activeMin: 20,
});
const R2 = recipe("r2", {
  ingredients: [{ ingredientId: "potato", qty: 500, unit: "g", optional: false, component: "main" }],
  activeMin: 15,
});
const R3 = recipe("r3", {
  ingredients: [{ ingredientId: "chicken", qty: 600, unit: "g", optional: false, component: "main" }],
  activeMin: 30,
});
const R4 = recipe("r4", {
  ingredients: [
    { ingredientId: "rice", qty: 200, unit: "g", optional: false, component: "main" },
    { ingredientId: "chicken", qty: 300, unit: "g", optional: false, component: "main" },
  ],
  activeMin: 25,
});
const R5 = recipe("r5", {
  ingredients: [{ ingredientId: "pasta", qty: 400, unit: "g", optional: false, component: "main" }],
  activeMin: 10,
});
// R6: needs oven
const R6 = recipe("r6", {
  equipment: { required: ["oven"] },
  ingredients: [{ ingredientId: "potato", qty: 500, unit: "g", optional: false, component: "main" }],
  activeMin: 20,
});
// R7: contains walnut allergen
const R7 = recipe("r7", {
  ingredients: [{ ingredientId: "walnut", qty: 100, unit: "g", optional: false, component: "main" }],
  declaredAllergens: ["walnut"],
});
// R8: unpriced ingredient
const R8 = recipe("r8", {
  ingredients: [{ ingredientId: "truffle", qty: 50, unit: "g", optional: false, component: "main" }],
  activeMin: 20,
});

const ALL_RECIPES = [R1, R2, R3, R4, R5, R6, R7, R8];

// --- Catalog: SKUs and offers for each ingredient ---

function sku(id: string, ingredientId: string, amount: number, unit: "g" | "ml" | "pcs" = "g"): Sku {
  return {
    id,
    ingredient_id: ingredientId,
    brand: "test",
    name: id,
    net_amount: amount,
    unit,
    sold_by: "pack",
    sale_increment: 1,
    allergens: [],
    allergen_status: "known",
    active: true,
  };
}

function offer(skuId: string, priceTetri: number, branchId = "b1"): Offer {
  return {
    id: `offer-${skuId}`,
    sku_id: skuId,
    branch_id: branchId,
    channel: "IN_STORE",
    price_tetri: priceTetri,
    source: "manual_observation",
    observed_at: "2026-11-22T10:00:00Z",
    valid_until: null,
    state: "ACTIVE",
  };
}

const SKUS: Sku[] = [
  sku("sku-rice", "rice", 1000),
  sku("sku-potato", "potato", 1000),
  sku("sku-chicken", "chicken", 1000),
  sku("sku-pasta", "pasta", 500),
  { ...sku("sku-walnut", "walnut", 200), allergens: ["walnut"], allergen_status: "known" },
  // no SKU for truffle — deliberately unpriced
];

const OFFERS: Offer[] = [
  offer("sku-rice", 300),     // 3 GEL/kg
  offer("sku-potato", 200),   // 2 GEL/kg
  offer("sku-chicken", 1200), // 12 GEL/kg
  offer("sku-pasta", 250),    // 2.5 GEL/500g
  offer("sku-walnut", 500),   // 5 GEL/200g
];

const CONTEXT: SuitabilityContext = {
  ingredients: new Map([
    ["rice", { allergens: [], category: "grain" }],
    ["potato", { allergens: [], category: "vegetable" }],
    ["chicken", { allergens: [], category: "meat" }],
    ["pasta", { allergens: [], category: "grain" }],
    ["walnut", { allergens: ["walnut"], category: "other" }],
    ["truffle", { allergens: [], category: "other" }],
  ]),
  skusByIngredient: new Map([
    ["rice", [SKUS[0]!]],
    ["potato", [SKUS[1]!]],
    ["chicken", [SKUS[2]!]],
    ["pasta", [SKUS[3]!]],
    ["walnut", [SKUS[4]!]],
    // truffle has no SKUs
  ]),
};

const HOUSEHOLD: Household & { adults: number; children: number; childFactor?: number; hasFridge: boolean } = {
  adults: 2,
  children: 0,
  hasFridge: true,
  allergens: [],
  excludedIngredientIds: [],
  diet: "none",
  servings: 2,
  equipment: ["stovetop"],
};

function baseRequest(overrides: Partial<GeneratePlansRequest> = {}): GeneratePlansRequest {
  return {
    dates: ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29"],
    mealTypes: ["dinner"],
    household: HOUSEHOLD,
    recipes: [R1, R2, R3, R4, R5],
    context: CONTEXT,
    pantryBatches: [],
    catalog: { skus: SKUS, offers: OFFERS },
    branchId: "b1",
    now: new Date("2026-11-22T12:00:00Z"),
    budgetTetri: 50_00, // 50 GEL
    contingencyTetri: 0,
    ...overrides,
  };
}

describe("generatePlans", () => {
  it("AT-50: walnut allergy + no oven → NO_SAFE_FEASIBLE_PLAN", () => {
    const result = generatePlans(
      baseRequest({
        recipes: [R6, R7],
        household: {
          ...HOUSEHOLD,
          allergens: ["walnut"],
          equipment: [], // no oven
        },
      }),
    );
    expect(result.plans).toHaveLength(0);
    expect(result.warnings).toContain("NO_SAFE_FEASIBLE_PLAN");
  });

  it("AT-51: tiny budget → BUDGET_NOT_FEASIBLE with the cheapest total", () => {
    const result = generatePlans(
      baseRequest({
        budgetTetri: 50, // 0.50 GEL — impossibly low for 7 dinners
      }),
    );
    expect(result.plans.length).toBeGreaterThan(0);
    const costPlan = result.plans.find((p) => p.profile === "LOWEST_CHECKOUT_COST")!;
    expect(costPlan.budget.status).toBe("BUDGET_NOT_FEASIBLE");
    expect(costPlan.basket.knownSubtotalTetri).toBeGreaterThan(0);
  });

  it("same request run twice returns identical plans", () => {
    const req = baseRequest();
    const a = generatePlans(req);
    const b = generatePlans(req);
    expect(a.plans.length).toBe(b.plans.length);
    for (let i = 0; i < a.plans.length; i++) {
      expect(a.plans[i]!.cookSlots.map((s) => s.recipe.id)).toEqual(
        b.plans[i]!.cookSlots.map((s) => s.recipe.id),
      );
      expect(a.plans[i]!.basket.knownSubtotalTetri).toBe(
        b.plans[i]!.basket.knownSubtotalTetri,
      );
    }
  });

  it("LOWEST_CHECKOUT_COST total <= other options' totals", () => {
    const result = generatePlans(baseRequest());
    expect(result.plans.length).toBe(3);
    const costPlan = result.plans.find((p) => p.profile === "LOWEST_CHECKOUT_COST")!;
    // compare only options that fill as many slots (a partial plan is cheaper by omission)
    for (const plan of result.plans.filter((p) => p.meals.length === costPlan.meals.length)) {
      expect(costPlan.basket.knownSubtotalTetri).toBeLessThanOrEqual(
        plan.basket.knownSubtotalTetri,
      );
    }
  });

  it("unpriced mandatory SKU → AFFORDABILITY_UNDETERMINED with lower bound", () => {
    const result = generatePlans(
      baseRequest({
        recipes: [R8], // truffle has no SKU/price
      }),
    );
    if (result.plans.length === 0) {
      // truffle has no SKU in context → evaluate deems it ineligible → no plan
      // We need truffle to have a SKU but no offer for AFFORDABILITY_UNDETERMINED
      // Let's adjust: add a truffle SKU to context but no offer
      const contextWithTruffle: SuitabilityContext = {
        ingredients: new Map([
          ...CONTEXT.ingredients,
          ["truffle", { allergens: [], category: "other" }],
        ]),
        skusByIngredient: new Map([
          ...CONTEXT.skusByIngredient,
          ["truffle", [sku("sku-truffle", "truffle", 50)]],
        ]),
      };
      const result2 = generatePlans(
        baseRequest({
          recipes: [R8],
          context: contextWithTruffle,
          catalog: { skus: [...SKUS, sku("sku-truffle", "truffle", 50)], offers: OFFERS },
        }),
      );
      expect(result2.plans.length).toBeGreaterThan(0);
      const plan = result2.plans[0]!;
      expect(plan.budget.status).toBe("AFFORDABILITY_UNDETERMINED");
      expect(plan.budget.lowerBoundTetri).toBeTypeOf("number");
    } else {
      const plan = result.plans[0]!;
      expect(plan.budget.status).toBe("AFFORDABILITY_UNDETERMINED");
      expect(plan.budget.lowerBoundTetri).toBeTypeOf("number");
    }
  });

  it("generates 3 plan options for a valid request", () => {
    const result = generatePlans(baseRequest());
    expect(result.plans.length).toBe(3);
    expect(result.plans.map((p) => p.profile)).toEqual(
      expect.arrayContaining([
        "LOWEST_CHECKOUT_COST",
        "LOWEST_COOKING_EFFORT",
        "MORE_VARIETY",
      ]),
    );
  });
});
