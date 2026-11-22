import { describe, it, expect } from "vitest";
import { generatePlans } from "./search";
import type { GeneratePlansRequest } from "./search-types";
import type { Recipe } from "../recipes/schema";
import type { SuitabilityContext, IngredientInfo } from "../suitability/evaluate";
import type { Sku, Offer } from "../types";

function makeRecipe(overrides: Partial<Recipe> = {}): Recipe {
  return {
    id: "rec_t01",
    slug: "test-stew",
    revision: 1,
    status: "PUBLISHED",
    title_ka: "ტესტი",
    title_en: "Test Stew",
    cuisine: "georgian",
    dishType: "main",
    mealSlots: ["lunch", "dinner"],
    baseServings: 4,
    activeMin: 30,
    totalMin: 60,
    equipment: { required: ["stove"] },
    ingredients: [
      { ingredientId: "ing_t01", qty: 500, unit: "g", component: "main", optional: false },
    ],
    steps: [{ n: 1, text_ka: "ტესტი", text_en: "Test step", ingredientRefs: [] }],
    declaredAllergens: [],
    dietTags: [],
    fridgeDays: 3,
    reheat: true,
    source: "test",
    license: "test",
    reviewedBy: "test",
    reviewedAt: "2026-01-01",
    ...overrides,
  };
}

function makeBreakfast(overrides: Partial<Recipe> = {}): Recipe {
  return makeRecipe({
    id: "rec_t_bk",
    slug: "test-oats",
    mealSlots: ["breakfast"],
    activeMin: 10,
    totalMin: 10,
    equipment: { required: [] },
    noCook: true,
    fridgeDays: 0,
    ...overrides,
  });
}

function buildRequest(overrides: Partial<GeneratePlansRequest> = {}): GeneratePlansRequest {
  const sku: Sku = {
    id: "sku_t01", ingredient_id: "ing_t01", brand: null, name: "Test 500g",
    net_amount: 500, unit: "g", sold_by: "pack", sale_increment: 500,
    allergens: [], allergen_status: "known", active: true,
  };
  const offer: Offer = {
    id: "off_t01", sku_id: "sku_t01", branch_id: "br_1", channel: "IN_STORE",
    price_tetri: 500, source: "manual_observation",
    observed_at: "2026-11-20T00:00:00Z", valid_until: null, state: "ACTIVE",
  };
  const ingInfo: IngredientInfo = { allergens: [], category: "legume" };
  const context: SuitabilityContext = {
    ingredients: new Map([["ing_t01", ingInfo]]),
    skusByIngredient: new Map([["ing_t01", [sku]]]),
  };
  return {
    dates: ["2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29"],
    mealTypes: ["breakfast", "lunch", "dinner"],
    household: {
      adults: 2, children: 0, hasFridge: true,
      allergens: [], excludedIngredientIds: [], diet: "none",
      servings: 2, equipment: ["stove", "oven"],
    },
    recipes: [makeRecipe(), makeBreakfast()],
    context,
    pantryBatches: [],
    catalog: { skus: [sku], offers: [offer] },
    branchId: "br_1",
    now: new Date("2026-11-24T08:00:00Z"),
    budgetTetri: 50_000,
    ...overrides,
  };
}

describe("search: cooking-day coverage", () => {
  it("cook Tue, eat Wed+Sat+Sun: Wednesday gets meals from Tuesday cooking", () => {
    const req = buildRequest({
      dates: ["2026-11-25", "2026-11-28", "2026-11-29"], // Wed, Sat, Sun
      cookingDates: ["2026-11-24"], // Tue
      recipes: [
        makeRecipe({ id: "rec_a", slug: "stew-a", fridgeDays: 3 }),
        makeRecipe({ id: "rec_b", slug: "stew-b", fridgeDays: 4 }),
        makeRecipe({ id: "rec_c", slug: "stew-c", fridgeDays: 2 }),
        makeBreakfast(),
      ],
    });
    const result = generatePlans(req);
    expect(result.plans.length).toBeGreaterThan(0);
    const plan = result.plans[0]!;

    // Tuesday must have cook slots (it's the cooking day)
    const tueCookSlots = plan.cookSlots.filter(cs => cs.date === "2026-11-24");
    expect(tueCookSlots.length).toBeGreaterThan(0);

    // Wednesday must have meals filled
    const wedMeals = plan.meals.filter(m => m.date === "2026-11-25");
    expect(wedMeals.length).toBeGreaterThan(0);

    // Cooking day should have non-zero cooking minutes
    const tueDay = plan.days.find(d => d.date === "2026-11-24");
    expect(tueDay).toBeDefined();
    expect(tueDay!.isCookingDay).toBe(true);
    expect(tueDay!.estimatedCookingMinutes).toBeGreaterThan(0);
  });

  it("cook Tue, eat Wed+Sat+Sun: unreachable days get unfilled slots or warnings", () => {
    const req = buildRequest({
      dates: ["2026-11-25", "2026-11-28", "2026-11-29"], // Wed, Sat, Sun
      cookingDates: ["2026-11-24"], // Tue
      recipes: [
        makeRecipe({ id: "rec_a", slug: "stew-a", fridgeDays: 3 }),
        makeRecipe({ id: "rec_b", slug: "stew-b", fridgeDays: 2 }),
        makeBreakfast(),
      ],
    });
    const result = generatePlans(req);
    expect(result.plans.length).toBeGreaterThan(0);
    const plan = result.plans[0]!;

    // Sunday (5 days after Tue) is unreachable with max fridgeDays=3
    const sunUnfilled = plan.unfilledSlots.filter(u => u.date === "2026-11-29");
    const hasNoCookSource = sunUnfilled.some(u => u.reason === "NO_COOK_SOURCE");

    // Either unfilled slots report the gap, or notes warn about it
    const hasWarningNote = result.notes.some(
      n => n.code === "EATING_DAYS_UNCOVERED" && n.dates?.includes("2026-11-29"),
    );
    expect(hasNoCookSource || hasWarningNote).toBe(true);
  });

  it("cook Tue, eat Wed+Sat+Sun: Saturday reachable with fridgeDays=4", () => {
    const req = buildRequest({
      dates: ["2026-11-25", "2026-11-28", "2026-11-29"], // Wed, Sat, Sun
      cookingDates: ["2026-11-24"], // Tue
      recipes: [
        makeRecipe({ id: "rec_long", slug: "long-stew", fridgeDays: 4, mealSlots: ["lunch", "dinner"] }),
        makeRecipe({ id: "rec_short", slug: "short-stew", fridgeDays: 2 }),
        makeBreakfast(),
      ],
    });
    const result = generatePlans(req);
    expect(result.plans.length).toBeGreaterThan(0);
    const plan = result.plans[0]!;

    // Saturday (4 days after Tue) should be reachable by rec_long (fridgeDays=4)
    const satMeals = plan.meals.filter(m => m.date === "2026-11-28");
    const satLunchDinner = satMeals.filter(m => m.mealType === "lunch" || m.mealType === "dinner");
    expect(satLunchDinner.length).toBeGreaterThan(0);
  });

  it("every cooking day that appears in the plan has at least one cook slot", () => {
    const req = buildRequest({
      dates: ["2026-11-25", "2026-11-26", "2026-11-27"], // Wed, Thu, Fri
      cookingDates: ["2026-11-24", "2026-11-26"], // Tue, Thu
      recipes: [
        makeRecipe({ id: "rec_a", slug: "stew-a", fridgeDays: 2 }),
        makeRecipe({ id: "rec_b", slug: "stew-b", fridgeDays: 1 }),
        makeBreakfast(),
      ],
    });
    const result = generatePlans(req);
    expect(result.plans.length).toBeGreaterThan(0);
    const plan = result.plans[0]!;

    const cookingDays = plan.days.filter(d => d.isCookingDay);
    for (const day of cookingDays) {
      const slotsOnDay = plan.cookSlots.filter(cs => cs.date === day.date);
      expect(slotsOnDay.length, `cooking day ${day.date} should have cook slots`).toBeGreaterThan(0);
    }
  });
});
