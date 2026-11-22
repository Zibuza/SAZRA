import { describe, it, expect } from "vitest";
import {
  expandEatSlots,
  buildCookAndLeftoverSlots,
  householdServings,
  INFEASIBLE_NO_FRIDGE,
  INFEASIBLE_LEFTOVER_EXPIRED,
  type PlanRequest,
  type HouseholdConfig,
} from "./slots";
import { computeDemand } from "./demand";
import type { Recipe } from "../recipes/schema";

function makeRecipe(overrides: Partial<Recipe> = {}): Recipe {
  return {
    id: "r1",
    slug: "r1",
    revision: 1,
    status: "PUBLISHED",
    title_ka: "test",
    title_en: "test",
    cuisine: "georgian",
    dishType: "main",
    mealSlots: ["dinner"],
    baseServings: 4,
    activeMin: 30,
    totalMin: 60,
    equipment: { required: [] },
    ingredients: [
      { ingredientId: "rice", qty: 400, unit: "g", component: "main", optional: false },
    ],
    steps: [],
    declaredAllergens: [],
    dietTags: [],
    fridgeDays: 3,
    reheat: true,
    source: "test",
    license: "test",
    reviewedBy: null,
    reviewedAt: null,
    ...overrides,
  };
}

const DATES_7 = [
  "2024-01-01", "2024-01-02", "2024-01-03", "2024-01-04",
  "2024-01-05", "2024-01-06", "2024-01-07",
];

const HOUSEHOLD_DEFAULT: HouseholdConfig = { adults: 2, children: 1, hasFridge: true };

// AT-06: 2 adults + 1 child, dinner override 3 portions: quantities scale to 3 once
it("AT-06: serving override replaces household servings", () => {
  const recipe = makeRecipe({ baseServings: 4 });
  const eatSlots = [{ date: "2024-01-01", mealType: "dinner" as const, servingOverride: 3 }];
  const cookAssignments = new Map([["2024-01-01|dinner", recipe]]);
  const result = buildCookAndLeftoverSlots(eatSlots, cookAssignments, HOUSEHOLD_DEFAULT);

  expect("code" in result).toBe(false);
  if ("code" in result) return;

  expect(result.cookSlots).toHaveLength(1);
  expect(result.cookSlots[0]!.servings).toBe(3);

  const demand = computeDemand(result.cookSlots);
  const rice = demand.find((d) => d.ingredientId === "rice");
  // 400g * (3/4) = 300g
  expect(rice?.qty).toBeCloseTo(300);
});

// AT-07: only dinners selected: no breakfast or lunch slots
it("AT-07: only selected meal types appear", () => {
  const request: PlanRequest = {
    dates: ["2024-01-01"],
    mealTypes: ["dinner"],
    household: HOUSEHOLD_DEFAULT,
  };
  const slots = expandEatSlots(request);
  expect(slots.every((s) => s.mealType === "dinner")).toBe(true);
  expect(slots.some((s) => s.mealType === "breakfast" || s.mealType === "lunch")).toBe(false);
});

// AT-08: cook Mon and Thu, eat dinner all week — batch yield covers every served portion
it("AT-08: leftover slots are distinct from cook slots", () => {
  const recipe = makeRecipe({ baseServings: 4, fridgeDays: 6 });
  // cook Monday and Thursday, eat dinner Mon-Sun
  const dates = ["2024-01-01", "2024-01-02", "2024-01-03", "2024-01-04", "2024-01-05", "2024-01-06", "2024-01-07"];
  const eatSlots = dates.map((date) => ({ date, mealType: "dinner" as const }));
  const cookAssignments = new Map([
    ["2024-01-01|dinner", recipe],
    ["2024-01-04|dinner", recipe],
  ]);
  const result = buildCookAndLeftoverSlots(eatSlots, cookAssignments, { ...HOUSEHOLD_DEFAULT, hasFridge: true });
  expect("code" in result).toBe(false);
  if ("code" in result) return;

  expect(result.cookSlots).toHaveLength(2);
  // leftover slots = all dinner slots that aren't cook slots
  expect(result.leftoverSlots.length).toBeGreaterThan(0);
  const totalSlots = result.cookSlots.length + result.leftoverSlots.length;
  expect(totalSlots).toBe(dates.length);

  // demand only from 2 cook slots, not from leftover slots
  const demand = computeDemand(result.cookSlots);
  const rice = demand.find((d) => d.ingredientId === "rice");
  // 2 cook slots x 400g * (householdServings(HOUSEHOLD_DEFAULT)/4)
  const hServ = householdServings(HOUSEHOLD_DEFAULT); // 2 + 1*0.6 = 2.6
  expect(rice?.qty).toBeCloseTo(2 * 400 * (hServ / 4));
});

// AT-57: leftover scheduled after fridgeDays window is rejected
it("AT-57: leftover past fridgeDays is rejected", () => {
  const recipe = makeRecipe({ baseServings: 4, fridgeDays: 2 });
  // cook Monday, eat dinner on Friday (4 days later — past fridgeDays=2)
  const eatSlots = [
    { date: "2024-01-01", mealType: "dinner" as const },
    { date: "2024-01-05", mealType: "dinner" as const },
  ];
  const cookAssignments = new Map([["2024-01-01|dinner", recipe]]);
  const result = buildCookAndLeftoverSlots(eatSlots, cookAssignments, { ...HOUSEHOLD_DEFAULT, hasFridge: true });

  expect("code" in result).toBe(true);
  if (!("code" in result)) return;
  expect(result.code).toBe(INFEASIBLE_LEFTOVER_EXPIRED);
});

// AT-58: no fridge — a plan relying on refrigerated leftovers is infeasible
it("AT-58: no fridge makes leftover-dependent plan infeasible", () => {
  const recipe = makeRecipe({ baseServings: 4, fridgeDays: 3 });
  // cook Monday, eat dinner on Tuesday (would need fridge)
  const eatSlots = [
    { date: "2024-01-01", mealType: "dinner" as const },
    { date: "2024-01-02", mealType: "dinner" as const },
  ];
  const cookAssignments = new Map([["2024-01-01|dinner", recipe]]);
  const noFridge: HouseholdConfig = { adults: 2, children: 0, hasFridge: false };
  const result = buildCookAndLeftoverSlots(eatSlots, cookAssignments, noFridge);

  expect("code" in result).toBe(true);
  if (!("code" in result)) return;
  expect(result.code).toBe(INFEASIBLE_NO_FRIDGE);
});
