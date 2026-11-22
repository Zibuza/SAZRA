import { describe, it, expect } from "vitest";
import { generatePlans } from "./search";
import type { GeneratePlansRequest } from "./search-types";
import type { Recipe } from "../recipes/schema";
import type { SuitabilityContext, IngredientInfo } from "../suitability/evaluate";
import type { Sku, Offer } from "../types";

// WEEK: Mon..Sun = 2026-11-23 .. 2026-11-29
const MON = "2026-11-23";
const TUE = "2026-11-24";
const WED = "2026-11-25";
const THU = "2026-11-26";
const FRI = "2026-11-27";
const SAT = "2026-11-28";
const SUN = "2026-11-29";

function makeRecipe(overrides: Partial<Recipe> = {}): Recipe {
  return {
    id: "rec_cov", slug: "cov-stew", revision: 1, status: "PUBLISHED",
    title_ka: "ტესტი", title_en: "Test Stew", cuisine: "georgian", dishType: "main",
    mealSlots: ["lunch", "dinner"], baseServings: 4, activeMin: 30, totalMin: 60,
    equipment: { required: ["stove"] },
    ingredients: [{ ingredientId: "ing_cov", qty: 500, unit: "g", component: "main", optional: false }],
    steps: [{ n: 1, text_ka: "ტესტი", text_en: "Test step", ingredientRefs: [] }],
    declaredAllergens: [], dietTags: [], fridgeDays: 2, reheat: true,
    source: "test", license: "test", reviewedBy: "test", reviewedAt: "2026-01-01",
    ...overrides,
  };
}

function makeBreakfast(overrides: Partial<Recipe> = {}): Recipe {
  return makeRecipe({
    id: "rec_cov_bk", slug: "cov-oats", mealSlots: ["breakfast"],
    activeMin: 10, totalMin: 10, equipment: { required: [] },
    noCook: true, fridgeDays: 0, ...overrides,
  });
}

function buildRequest(overrides: Partial<GeneratePlansRequest> = {}): GeneratePlansRequest {
  const sku: Sku = {
    id: "sku_cov", ingredient_id: "ing_cov", brand: null, name: "Test 500g",
    net_amount: 500, unit: "g", sold_by: "pack", sale_increment: 500,
    allergens: [], allergen_status: "known", active: true,
  };
  const offer: Offer = {
    id: "off_cov", sku_id: "sku_cov", branch_id: "br_1", channel: "IN_STORE",
    price_tetri: 500, source: "manual_observation",
    observed_at: "2026-11-20T00:00:00Z", valid_until: null, state: "ACTIVE",
  };
  const ingInfo: IngredientInfo = { allergens: [], category: "legume" };
  const context: SuitabilityContext = {
    ingredients: new Map([["ing_cov", ingInfo]]),
    skusByIngredient: new Map([["ing_cov", [sku]]]),
  };
  return {
    dates: [WED, THU, FRI, SAT, SUN],
    mealTypes: ["breakfast", "lunch", "dinner"],
    household: {
      adults: 2, children: 0, hasFridge: true,
      allergens: [], excludedIngredientIds: [], diet: "none",
      servings: 2, equipment: ["stove", "oven"],
    },
    recipes: [makeRecipe(), makeBreakfast()],
    context, pantryBatches: [],
    catalog: { skus: [sku], offers: [offer] },
    branchId: "br_1", now: new Date("2026-11-22T08:00:00Z"),
    budgetTetri: 50_000, ...overrides,
  };
}

describe("search: uncovered eating days", () => {
  // T1
  it("eat Wed+Sat+Sun, cook Tue only: Sat and Sun are uncovered", () => {
    const res = generatePlans(buildRequest({
      dates: [WED, SAT, SUN],
      cookingDates: [TUE],
      recipes: [makeRecipe({ fridgeDays: 2 }), makeBreakfast()],
    }));
    const dates = res.uncoveredDays.map((u) => u.date);
    expect(dates).toContain(SAT);
    expect(dates).toContain(SUN);
    expect(dates).not.toContain(WED); // Wed is 1 day after Tue, within fridgeDays
    // each uncovered day carries a reason explaining the gap
    const sat = res.uncoveredDays.find((u) => u.date === SAT)!;
    expect(sat.cookDate).toBe(TUE);
    expect(sat.reason).toMatch(/cooking day/);
  });

  // T2
  it("eat all 7 days, cook Mon+Thu: all days covered", () => {
    const res = generatePlans(buildRequest({
      dates: [MON, TUE, WED, THU, FRI, SAT, SUN],
      cookingDates: [MON, THU],
      recipes: [makeRecipe({ fridgeDays: 3 }), makeBreakfast()],
    }));
    expect(res.uncoveredDays).toEqual([]);
  });

  // T3
  it("partial plan marks uncovered days with UNCOVERED status, not silently empty", () => {
    const res = generatePlans(buildRequest({
      dates: [WED, SAT, SUN],
      cookingDates: [TUE],
      recipes: [makeRecipe({ fridgeDays: 2 }), makeBreakfast()],
    }));
    expect(res.plans.length).toBeGreaterThan(0);
    const plan = res.plans[0]!;
    const satDay = plan.days.find((d) => d.date === SAT)!;
    const sunDay = plan.days.find((d) => d.date === SUN)!;
    const wedDay = plan.days.find((d) => d.date === WED)!;
    expect(satDay.uncovered).toBe(true);
    expect(sunDay.uncovered).toBe(true);
    expect(wedDay.uncovered).toBe(false); // covered from Tuesday's batch
  });

  // S6.9b T3: dishes keep 3 days, so Sat (4 days after Tue) and Sun (5) are both out of reach
  it("cook Tue, eat Wed+Sat+Sun, fridgeDays 3: both Saturday AND Sunday are uncovered", () => {
    const res = generatePlans(buildRequest({
      dates: [WED, SAT, SUN], cookingDates: [TUE],
      recipes: [makeRecipe({ fridgeDays: 3 }), makeBreakfast()],
    }));
    expect(res.uncoveredDays.map((u) => u.date)).toEqual([SAT, SUN]);
    // a 4-day dish reaches Saturday, so only Sunday stays uncovered
    const longer = generatePlans(buildRequest({
      dates: [WED, SAT, SUN], cookingDates: [TUE],
      recipes: [makeRecipe({ fridgeDays: 4 }), makeBreakfast()],
    }));
    expect(longer.uncoveredDays.map((u) => u.date)).toEqual([SUN]);
  });

  // S6.9b T4: per-slot status, so a day with only a quick breakfast still shows lunch/dinner as empty
  it("uncovered days mark lunch and dinner slots UNCOVERED; filled slots are PLANNED", () => {
    const res = generatePlans(buildRequest({
      dates: [WED, SAT, SUN], cookingDates: [TUE],
      recipes: [makeRecipe({ fridgeDays: 3 }), makeBreakfast()],
    }));
    const plan = res.plans[0]!;
    for (const date of [SAT, SUN]) {
      const slots = plan.days.find((d) => d.date === date)!.slotStatus;
      expect(slots.map((s) => s.mealType)).toEqual(["breakfast", "lunch", "dinner"]);
      const status = Object.fromEntries(slots.map((s) => [s.mealType, s.status]));
      expect(status.lunch).toBe("UNCOVERED");
      expect(status.dinner).toBe("UNCOVERED");
      // PLANNED exactly when the plan has a meal there (a quick breakfast may or may not be placed)
      for (const s of slots) {
        const has = plan.meals.some((m) => m.date === date && m.mealType === s.mealType);
        expect(s.status).toBe(has ? "PLANNED" : "UNCOVERED");
      }
    }
    // Wed is covered: an empty slot there (one-recipe fixture) is UNFILLED, never UNCOVERED
    const wed = plan.days.find((d) => d.date === WED)!;
    expect(wed.slotStatus.some((s) => s.status === "UNCOVERED")).toBe(false);
    expect(wed.slotStatus.find((s) => s.mealType === "lunch")!.status).toBe("PLANNED");
    // the cooking day itself is not an eating day: no slots to report
    expect(plan.days.find((d) => d.date === TUE)!.slotStatus).toEqual([]);
  });

  // T4
  it("fully covered plan has an empty uncoveredDays array", () => {
    const res = generatePlans(buildRequest()); // cookingDates default to every eating day
    expect(res.uncoveredDays).toEqual([]);
    for (const plan of res.plans) {
      for (const day of plan.days) expect(day.uncovered).toBe(false);
    }
  });
});
