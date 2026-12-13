import { describe, expect, it } from "vitest";
import { computeRecipeNutrition, nutritionBlockers } from "../src/nutrition/compute";
import type { NutritionIngredient, NutritionRow } from "../src/nutrition/compute";
import { slotFit } from "../src/nutrition/bands";
import { validateRecipe } from "../src/recipes/validate";
import type { Recipe, RecipeIngredient } from "../src/recipes/schema";

function ing(group: string, extra: Partial<NutritionIngredient> = {}): NutritionIngredient {
  return { group, gPerPiece: null, gPerMl: null, edibleYield: 1, ...extra };
}

function row(kcal: number, extra: Partial<NutritionRow> = {}): NutritionRow {
  return { kcal, proteinG: 0, fatG: 0, carbsG: 0, fiberG: 0, sodiumMg: 0, source: "usda", ...extra };
}

const negligible: NutritionRow = {
  kcal: null, proteinG: null, fatG: null, carbsG: null, fiberG: null, sodiumMg: null,
  source: "negligible",
};

const ingredients = new Map<string, NutritionIngredient>([
  ["chicken", ing("meat")],
  ["rice", ing("grain")],
  ["egg", ing("egg", { gPerPiece: 50 })],
  ["oil", ing("fat", { gPerMl: 0.9 })],
  ["spice", ing("spice")],
  ["potato", ing("starchy_root")],
  ["tomato", ing("vegetable", { edibleYield: 0.9 })],
  ["brine", ing("condiment")],
  ["unlisted", ing("vegetable")],
]);

const nutrition = new Map<string, NutritionRow>([
  ["chicken", row(120, { proteinG: 22.5 })],
  ["rice", row(360, { proteinG: 7 })],
  ["egg", row(140)],
  ["oil", row(900)],
  ["spice", negligible],
  ["potato", row(80)],
  ["tomato", row(18)],
  ["brine", row(0, { sodiumMg: 400 })],
]);

function line(ingredientId: string, qty: number, extra: Partial<RecipeIngredient> = {}): RecipeIngredient {
  return { ingredientId, qty, unit: "g", component: "main", optional: false, ...extra };
}

function compute(lines: RecipeIngredient[], baseServings = 1) {
  return computeRecipeNutrition({ ingredients: lines, baseServings }, ingredients, nutrition);
}

function within1pct(actual: number | undefined, expected: number) {
  expect(Math.abs((actual ?? NaN) - expected)).toBeLessThanOrEqual(expected * 0.01);
}

describe("computeRecipeNutrition", () => {
  it("T1 sums raw chicken and rice per serving", () => {
    const n = compute([line("chicken", 200), line("rice", 300)], 2);
    within1pct(n?.kcal, 660); // (200*1.2 + 300*3.6) / 2
    within1pct(n?.proteinG ?? undefined, 33);
  });

  it("T2 returns null when an ingredient has no nutrition row", () => {
    const lines = [line("rice", 100), line("unlisted", 50)];
    expect(compute(lines)).toBeNull();
    expect(nutritionBlockers({ ingredients: lines, baseServings: 1 }, ingredients, nutrition))
      .toEqual(["unlisted"]);
  });

  it("T3 ignores up to 5 g of negligible spice per serving, not more", () => {
    expect(compute([line("rice", 200), line("spice", 6)], 2)?.kcal).toBeCloseTo(360);
    expect(compute([line("rice", 200), line("spice", 16)], 2)).toBeNull();
  });

  it("T3 applies the 5 g limit to all negligible lines together", () => {
    expect(compute([line("rice", 100), line("spice", 3), line("spice", 3)])).toBeNull();
  });

  it("T4 converts pcs with g_per_piece and ml with g_per_ml", () => {
    expect(compute([line("egg", 2, { unit: "pcs" })])?.kcal).toBeCloseTo(140);
    expect(compute([line("oil", 30, { unit: "ml" })])?.kcal).toBeCloseTo(243);
  });

  it("T4 returns null when the weight per piece or ml is unknown", () => {
    expect(compute([line("rice", 2, { unit: "pcs" })])).toBeNull();
    expect(compute([line("rice", 30, { unit: "ml" })])).toBeNull();
  });

  it("T5 excludes optional ingredients, even unlisted ones", () => {
    const n = compute([
      line("rice", 100),
      line("oil", 50, { optional: true }),
      line("unlisted", 50, { optional: true }),
    ]);
    expect(n?.kcal).toBeCloseTo(360);
  });

  it("T6 turns 400 mg sodium into 1.0 g salt", () => {
    expect(compute([line("brine", 100)])?.saltG).toBeCloseTo(1.0);
  });

  it("T7 counts tomatoes, not potatoes, toward vegFruitG", () => {
    expect(compute([line("potato", 200)])?.vegFruitG).toBe(0);
    expect(compute([line("potato", 200), line("tomato", 100)])?.vegFruitG).toBeCloseTo(90);
  });

  it("keeps a single missing value null, never 0", () => {
    const rows = new Map(nutrition).set("rice", row(360, { fiberG: null }));
    const n = computeRecipeNutrition({ ingredients: [line("rice", 100)], baseServings: 1 }, ingredients, rows);
    expect(n?.fiberG).toBeNull();
    expect(n?.kcal).toBeCloseTo(360);
  });

  it("returns null when energy is missing", () => {
    const rows = new Map(nutrition).set("rice", { ...row(0), kcal: null });
    expect(computeRecipeNutrition({ ingredients: [line("rice", 100)], baseServings: 1 }, ingredients, rows))
      .toBeNull();
  });
});

const opts = {
  ingredientIds: new Set(ingredients.keys()),
  ingredientAllergens: new Map<string, string[]>(),
  ingredients,
  nutrition,
};

function recipe(mealSlots: string[], lines: RecipeIngredient[], status: Recipe["status"] = "PUBLISHED"): Recipe {
  return {
    id: "rec_t", slug: "t", revision: 1, status, title_ka: "ტ", title_en: "T",
    cuisine: "georgian", dishType: "main", mealSlots, baseServings: 1,
    activeMin: 5, totalMin: 5, equipment: { required: [] }, ingredients: lines,
    steps: [{ n: 1, text_ka: "ა", text_en: "a", ingredientRefs: [] }],
    declaredAllergens: [], dietTags: [], fridgeDays: 1, reheat: false,
    source: "test", license: "original", reviewedBy: "t", reviewedAt: "2026-11-01",
  };
}

describe("slot bands", () => {
  const meal = [line("chicken", 250)]; // 300 kcal, 56 g protein

  it("T8 a 300 kcal recipe fails the dinner band and passes breakfast", () => {
    const n = compute(meal)!;
    expect(slotFit(n, "dinner")).toMatchObject({ inBand: false, kcalStatus: "low" });
    expect(slotFit(n, "breakfast")).toMatchObject({ inBand: true, kcalStatus: "ok" });
    expect(validateRecipe(recipe(["dinner"], meal), opts).valid).toBe(false);
    expect(validateRecipe(recipe(["breakfast"], meal), opts).valid).toBe(true);
  });

  it("warns for the declared slots a publishable recipe misses", () => {
    const result = validateRecipe(recipe(["breakfast", "dinner"], meal), opts);
    expect(result.valid).toBe(true);
    if (result.valid) expect(result.warnings.join()).toContain("dinner");
  });

  it("warns on low protein, high salt and unknown values", () => {
    const n = compute([line("rice", 100), line("brine", 600)])!;
    expect(slotFit(n, "lunch")).toMatchObject({ proteinWarn: true, saltWarn: true });
    expect(slotFit({ ...n, proteinG: null, saltG: null }, "lunch"))
      .toMatchObject({ proteinWarn: true, saltWarn: true });
  });

  it("blocks publishing without nutrition but leaves drafts alone", () => {
    const lines = [line("rice", 100), line("unlisted", 50)];
    const published = validateRecipe(recipe(["lunch"], lines), opts);
    expect(published.valid).toBe(false);
    if (!published.valid) expect(published.errors.join()).toContain("unlisted");
    expect(validateRecipe(recipe(["lunch"], lines, "DRAFT"), opts).valid).toBe(true);
  });
});
