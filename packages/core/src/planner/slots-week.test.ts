import { describe, it, expect } from "vitest";
import { nextMondayIso, weekDatesFromIndices, weekdayOf } from "./week-dates";
import { generatePlans } from "./search";
import type { GeneratePlansRequest } from "./search-types";
import type { Recipe } from "../recipes/schema";
import type { SuitabilityContext } from "../suitability/evaluate";

// Day chips: 0=Mon(ორ) 1=Tue(სამ) 2=Wed(ოთხ) 3=Thu(ხუთ) 4=Fri(პარ) 5=Sat(შაბ) 6=Sun(კვი)
const MON = "2026-11-23";

function recipe(overrides: Partial<Recipe>): Recipe {
  return {
    id: "rec_w", slug: "w", revision: 1, status: "PUBLISHED", title_ka: "ტ", title_en: "T",
    cuisine: "georgian", dishType: "main", mealSlots: ["lunch", "dinner"], baseServings: 4,
    activeMin: 30, totalMin: 60, equipment: { required: [] },
    ingredients: [{ ingredientId: "ing_w", qty: 500, unit: "g", component: "main", optional: false }],
    steps: [], declaredAllergens: [], dietTags: [], fridgeDays: 2, reheat: true,
    source: "test", license: "test", reviewedBy: "test", reviewedAt: "2026-01-01", ...overrides,
  };
}

function request(dates: string[], cookingDates: string[]): GeneratePlansRequest {
  const context: SuitabilityContext = {
    ingredients: new Map([["ing_w", { allergens: [], category: "legume" }]]),
    skusByIngredient: new Map([["ing_w", [{
      id: "sku_w", ingredient_id: "ing_w", brand: null, name: "W 500g", net_amount: 500, unit: "g",
      sold_by: "pack", sale_increment: 500, allergens: [], allergen_status: "known", active: true,
    }]]]),
  };
  return {
    dates, cookingDates, mealTypes: ["lunch", "dinner"],
    household: { adults: 2, children: 0, hasFridge: true, allergens: [], excludedIngredientIds: [], diet: "none", servings: 2, equipment: [] },
    recipes: [recipe({})], context, pantryBatches: [],
    catalog: { skus: [...context.skusByIngredient.get("ing_w")!], offers: [{
      id: "off_w", sku_id: "sku_w", branch_id: "br_1", channel: "IN_STORE", price_tetri: 500,
      source: "manual_observation", observed_at: "2026-11-20T00:00:00Z", valid_until: null, state: "ACTIVE",
    }] },
    branchId: "br_1", now: new Date("2026-11-22T08:00:00Z"), budgetTetri: 50_000,
  };
}

describe("week dates from day-chip indices", () => {
  it("next Monday comes from local calendar fields, not UTC (UTC+4 midnight stays on its own day)", () => {
    expect(nextMondayIso(new Date(2026, 10, 22, 0, 30))).toBe(MON); // Sunday 00:30 local
    expect(nextMondayIso(new Date(2026, 10, 23, 0, 30))).toBe("2026-11-30"); // Monday -> the following Monday
    expect(nextMondayIso(new Date(2026, 10, 28, 23, 59))).toBe("2026-11-30"); // Saturday late
  });

  // T1
  it("cooking day index 1 (Tuesday/სამ) is a Tuesday, not a Monday", () => {
    const [tue] = weekDatesFromIndices(MON, [1]);
    expect(tue).toBe("2026-11-24");
    expect(weekdayOf(tue!)).toBe(1);
    const res = generatePlans(request(weekDatesFromIndices(MON, [2]), weekDatesFromIndices(MON, [1])));
    const cooking = res.plans[0]!.days.filter((d) => d.isCookingDay).map((d) => weekdayOf(d.date));
    expect(cooking).toEqual([1]);
  });

  // T2
  it("eating days [2,5,6] (Wed,Sat,Sun) give slots on all three days, Sunday included", () => {
    const dates = weekDatesFromIndices(MON, [6, 2, 5]);
    expect(dates).toEqual(["2026-11-25", "2026-11-28", "2026-11-29"]);
    expect(dates.map(weekdayOf)).toEqual([2, 5, 6]);
    const res = generatePlans(request(dates, weekDatesFromIndices(MON, [1])));
    const days = res.plans[0]!.days.map((d) => d.date);
    for (const d of dates) expect(days).toContain(d);
  });

  it("drops out-of-range and duplicate indices", () => {
    expect(weekDatesFromIndices(MON, [0, 0, 7, -1, 6])).toEqual([MON, "2026-11-29"]);
  });
});
