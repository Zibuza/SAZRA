import { describe, it, expect } from "vitest";
import { computeDemand } from "./demand";
import type { CookSlot } from "./slots";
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
    ingredients: [],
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

// AT-17: two recipes need 250 g and 400 g rice: aggregated demand 650 g before pantry
it("AT-17: rice demand aggregates across cook slots", () => {
  const recipe1 = makeRecipe({
    id: "r1",
    baseServings: 4,
    ingredients: [
      { ingredientId: "rice", qty: 250, unit: "g", component: "main", optional: false },
    ],
  });
  const recipe2 = makeRecipe({
    id: "r2",
    baseServings: 4,
    ingredients: [
      { ingredientId: "rice", qty: 400, unit: "g", component: "main", optional: false },
    ],
  });

  const cookSlots: CookSlot[] = [
    { date: "2024-01-01", mealType: "dinner", recipe: recipe1, servings: 4 },
    { date: "2024-01-03", mealType: "dinner", recipe: recipe2, servings: 4 },
  ];

  const demand = computeDemand(cookSlots);
  const rice = demand.find((d) => d.ingredientId === "rice");
  expect(rice).toBeDefined();
  expect(rice?.qty).toBeCloseTo(650);
  expect(rice?.unit).toBe("g");
});
