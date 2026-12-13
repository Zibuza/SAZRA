import { describe, it, expect } from "vitest";
import { validateRecipe } from "./validate";

// Ingredient map used by all tests: ing_063 = walnut, ing_017 = onion, ing_064 = salt
const ingredientIds = new Set(["ing_017", "ing_063", "ing_064"]);
const ingredientAllergens = new Map<string, string[]>([
  ["ing_017", []],       // onion — no allergens
  ["ing_063", ["walnut"]], // walnut
  ["ing_064", []],       // salt — no allergens
]);
// Weights and values that put the four-serving pkhali fixture inside the lunch band.
const ingredients = new Map(
  [...ingredientIds].map((id) => [id, { group: "vegetable", gPerPiece: null, gPerMl: null, edibleYield: 1 }])
);
const row = { proteinG: 0, fatG: 0, carbsG: 0, fiberG: 0, sodiumMg: 0, source: "usda" as const };
const nutrition = new Map([
  ["ing_017", { ...row, kcal: 500 }],
  ["ing_063", { ...row, kcal: 650 }],
  ["ing_064", { ...row, kcal: 0 }],
]);
const opts = { ingredientIds, ingredientAllergens, ingredients, nutrition };

// Minimal valid DRAFT recipe (pkhali-like, walnut in sauce component)
const PKHALI_DRAFT = {
  id: "rec_pkhali_01",
  slug: "pkhali",
  revision: 1,
  status: "DRAFT",
  title_ka: "ფხალი",
  title_en: "Pkhali",
  cuisine: "georgian",
  dishType: "appetizer",
  mealSlots: ["lunch"],
  baseServings: 4,
  activeMin: 20,
  totalMin: 30,
  equipment: { required: [] },
  ingredients: [
    { ingredientId: "ing_017", qty: 200, unit: "g", component: "main", optional: false },
    { ingredientId: "ing_063", qty: 100, unit: "g", component: "sauce", optional: false },
    { ingredientId: "ing_064", qty: 5,   unit: "g", component: "main", optional: false },
  ],
  steps: [{ n: 1, text_ka: "შეურიეთ", text_en: "Mix together.", ingredientRefs: [] }],
  declaredAllergens: ["walnut"],
  dietTags: ["vegetarian"],
  fridgeDays: 2,
  reheat: false,
  source: "MVP-0 draft",
  license: "original",
  reviewedBy: null,
  reviewedAt: null,
};

// Minimal valid DRAFT recipe with no allergens (simple salad)
const SALAD_DRAFT = {
  id: "rec_salad_01",
  slug: "simple-salad",
  revision: 1,
  status: "DRAFT",
  title_ka: "სალათი",
  title_en: "Simple Salad",
  cuisine: "georgian",
  dishType: "salad",
  mealSlots: ["lunch", "dinner"],
  baseServings: 2,
  activeMin: 10,
  totalMin: 10,
  equipment: { required: [] },
  ingredients: [
    { ingredientId: "ing_017", qty: 150, unit: "g", component: "main", optional: false },
    { ingredientId: "ing_064", qty: 3,   unit: "g", component: "main", optional: false },
  ],
  steps: [{ n: 1, text_ka: "დაჭერით", text_en: "Chop and serve.", ingredientRefs: [] }],
  declaredAllergens: [],
  dietTags: ["vegan"],
  fridgeDays: 1,
  reheat: false,
  source: "MVP-0 draft",
  license: "original",
  reviewedBy: null,
  reviewedAt: null,
};

describe("validateRecipe", () => {
  it("accepts a valid DRAFT recipe", () => {
    const result = validateRecipe(PKHALI_DRAFT, opts);
    expect(result.valid).toBe(true);
  });

  it("accepts a valid DRAFT recipe with no allergens", () => {
    const result = validateRecipe(SALAD_DRAFT, opts);
    expect(result.valid).toBe(true);
  });

  it("rejects a recipe with walnut only in garnish but not in declaredAllergens", () => {
    const recipe = {
      ...SALAD_DRAFT,
      ingredients: [
        ...SALAD_DRAFT.ingredients,
        { ingredientId: "ing_063", qty: 10, unit: "g", component: "garnish", optional: false },
      ],
      declaredAllergens: [], // walnut missing
    };
    const result = validateRecipe(recipe, opts);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some(e => e.includes("walnut"))).toBe(true);
    }
  });

  it("rejects a PUBLISHED recipe without reviewedBy", () => {
    const recipe = {
      ...PKHALI_DRAFT,
      status: "PUBLISHED",
      reviewedBy: null,
      reviewedAt: "2026-11-01T00:00:00Z",
    };
    const result = validateRecipe(recipe, opts);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some(e => e.includes("reviewedBy"))).toBe(true);
    }
  });

  it("rejects a PUBLISHED recipe without reviewedAt", () => {
    const recipe = {
      ...PKHALI_DRAFT,
      status: "PUBLISHED",
      reviewedBy: "Nikoloz",
      reviewedAt: null,
    };
    const result = validateRecipe(recipe, opts);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some(e => e.includes("reviewedAt"))).toBe(true);
    }
  });

  it("rejects an unknown ingredientId with the id in the error message", () => {
    const recipe = {
      ...SALAD_DRAFT,
      ingredients: [
        ...SALAD_DRAFT.ingredients,
        { ingredientId: "ing_UNKNOWN_XYZ", qty: 50, unit: "g", component: "main", optional: false },
      ],
    };
    const result = validateRecipe(recipe, opts);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some(e => e.includes("ing_UNKNOWN_XYZ"))).toBe(true);
    }
  });

  it("accepts a fully valid PUBLISHED recipe", () => {
    const recipe = {
      ...PKHALI_DRAFT,
      status: "PUBLISHED",
      reviewedBy: "Nikoloz",
      reviewedAt: "2026-11-01T00:00:00Z",
    };
    const result = validateRecipe(recipe, opts);
    expect(result.valid).toBe(true);
  });

  it("rejects a PUBLISHED recipe with no steps", () => {
    const recipe = {
      ...PKHALI_DRAFT,
      status: "PUBLISHED",
      reviewedBy: "Nikoloz",
      reviewedAt: "2026-11-01T00:00:00Z",
      steps: [],
    };
    const result = validateRecipe(recipe, opts);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some(e => e.includes("step"))).toBe(true);
    }
  });

  it("rejects a recipe with qty <= 0", () => {
    const recipe = {
      ...SALAD_DRAFT,
      ingredients: [
        { ingredientId: "ing_017", qty: 0, unit: "g", component: "main", optional: false },
      ],
    };
    const result = validateRecipe(recipe, opts);
    expect(result.valid).toBe(false);
  });

  it("rejects declaredAllergens that list an allergen no ingredient has", () => {
    const recipe = {
      ...SALAD_DRAFT,
      declaredAllergens: ["egg"], // no egg ingredient
    };
    const result = validateRecipe(recipe, opts);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.some(e => e.includes("egg"))).toBe(true);
    }
  });
});
