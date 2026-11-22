import { describe, it, expect } from "vitest";
import { evaluateRecipe } from "./evaluate";
import type { Household, IngredientInfo, Pantry, SuitabilityContext } from "./evaluate";
import type { Recipe, RecipeIngredient } from "../recipes/schema";
import type { AllergenStatus, Sku } from "../types";

// --- shared catalog: ingredientId -> allergens + category ---
const ING = new Map<string, IngredientInfo>([
  ["veg_onion", { allergens: [], category: "vegetable" }],
  ["veg_tomato", { allergens: [], category: "vegetable" }],
  ["herb_coriander_leaves", { allergens: [], category: "spice" }],
  ["herb_coriander_seed", { allergens: [], category: "spice" }],
  ["nut_walnut", { allergens: ["walnut"], category: "other" }],
  ["meat_chicken", { allergens: [], category: "meat" }],
  ["bread_flatbread", { allergens: [], category: "grain" }],
  ["cond_ajika", { allergens: [], category: "condiment" }],
]);

function ing(
  ingredientId: string,
  component: RecipeIngredient["component"],
  extra: Partial<RecipeIngredient> = {},
): RecipeIngredient {
  return { ingredientId, qty: 100, unit: "g", component, optional: false, ...extra };
}

const baseRecipe: Recipe = {
  id: "rec_x",
  slug: "x",
  revision: 1,
  status: "PUBLISHED",
  title_ka: "ა",
  title_en: "X",
  cuisine: "georgian",
  dishType: "main",
  mealSlots: ["dinner"],
  baseServings: 4,
  activeMin: 20,
  totalMin: 30,
  equipment: { required: [] },
  ingredients: [ing("veg_onion", "main")],
  steps: [{ n: 1, text_ka: "ა", text_en: "Cook.", ingredientRefs: [] }],
  declaredAllergens: [],
  dietTags: [],
  fridgeDays: 2,
  reheat: false,
  source: "MVP-0 draft",
  license: "original",
  reviewedBy: "Nikoloz",
  reviewedAt: "2026-11-01T00:00:00Z",
};

const baseHousehold: Household = {
  allergens: [],
  excludedIngredientIds: [],
  diet: "none",
  servings: 4,
  equipment: ["stove", "oven", "pot", "pan"],
  maxTotalMin: null,
  cuisinePreferences: [],
  softDislikeIngredientIds: [],
  strictAllergen: false,
};

const emptyPantry: Pantry = { confirmedIngredientIds: [] };

function sku(
  id: string,
  ingredientId: string,
  allergens: string[] = [],
  status: AllergenStatus = "known",
): Sku {
  return {
    id,
    ingredient_id: ingredientId,
    brand: null,
    name: id,
    net_amount: 500,
    unit: "g",
    sold_by: "pack",
    sale_increment: 1,
    allergens,
    allergen_status: status,
    active: true,
  };
}

function makeCtx(skus: Sku[]): SuitabilityContext {
  const skusByIngredient = new Map<string, Sku[]>();
  for (const s of skus) {
    const arr = skusByIngredient.get(s.ingredient_id) ?? [];
    arr.push(s);
    skusByIngredient.set(s.ingredient_id, arr);
  }
  return { ingredients: ING, skusByIngredient };
}

describe("evaluateRecipe", () => {
  it("AT-09: no oven, recipe needs oven only -> MISSING_APPLIANCE_OVEN", () => {
    const recipe: Recipe = { ...baseRecipe, equipment: { required: ["oven"] } };
    const household: Household = { ...baseHousehold, equipment: ["stove", "pan"] };
    const ctx = makeCtx([sku("sku_onion", "veg_onion")]);

    const r = evaluateRecipe(recipe, household, "dinner", ctx, emptyPantry, {});

    expect(r.eligible).toBe(false);
    expect(r.hardFailures).toContain("MISSING_APPLIANCE_OVEN");
  });

  it("AT-11: walnut allergy, pkhali with walnut in the paste (sauce) -> excluded", () => {
    const recipe: Recipe = {
      ...baseRecipe,
      slug: "pkhali",
      ingredients: [ing("veg_onion", "main"), ing("nut_walnut", "sauce")],
      declaredAllergens: ["walnut"],
    };
    const household: Household = { ...baseHousehold, allergens: ["walnut"] };
    const ctx = makeCtx([sku("sku_onion", "veg_onion"), sku("sku_walnut", "nut_walnut", ["walnut"])]);

    const r = evaluateRecipe(recipe, household, "dinner", ctx, emptyPantry, {});

    expect(r.eligible).toBe(false);
    expect(r.hardFailures).toContain("EXCLUDED_ALLERGEN_WALNUT");
  });

  it("AT-12: SKU with unknown sesame status in strict mode -> not designated safe", () => {
    const recipe: Recipe = {
      ...baseRecipe,
      ingredients: [ing("veg_onion", "main"), ing("bread_flatbread", "main")],
    };
    const ctx = makeCtx([
      sku("sku_onion", "veg_onion"),
      sku("sku_bread", "bread_flatbread", [], "unknown"),
    ]);

    const strict: Household = { ...baseHousehold, allergens: ["sesame"], strictAllergen: true };
    const r = evaluateRecipe(recipe, strict, "dinner", ctx, emptyPantry, {});

    expect(r.eligible).toBe(false);
    expect(r.hardFailures).toContain("EXCLUDED_ALLERGEN_SESAME");
    // the unknown-status SKU must never be designated safe
    expect(r.safeSkuIdsByIngredient["bread_flatbread"] ?? []).not.toContain("sku_bread");

    // sanity: outside strict mode the unknown status does not block
    const lenient: Household = { ...baseHousehold, allergens: ["sesame"], strictAllergen: false };
    const r2 = evaluateRecipe(recipe, lenient, "dinner", ctx, emptyPantry, {});
    expect(r2.eligible).toBe(true);
  });

  it("AT-13: soft dislike of tomato -> lower soft score, still eligible", () => {
    const recipe: Recipe = {
      ...baseRecipe,
      ingredients: [ing("veg_onion", "main"), ing("veg_tomato", "main")],
    };
    const ctx = makeCtx([sku("sku_onion", "veg_onion"), sku("sku_tomato", "veg_tomato")]);

    const base = evaluateRecipe(recipe, baseHousehold, "dinner", ctx, emptyPantry, {});
    const disliked = evaluateRecipe(
      recipe,
      { ...baseHousehold, softDislikeIngredientIds: ["veg_tomato"] },
      "dinner",
      ctx,
      emptyPantry,
      {},
    );

    expect(disliked.eligible).toBe(true);
    expect(disliked.softScore).toBeLessThan(base.softScore);
    expect(disliked.explanationCodes).toContain("SOFT_DISLIKE_veg_tomato");
  });

  it("AT-14: hard exclusion of coriander leaves rejects the garnish recipe; coriander seed passes", () => {
    const household: Household = {
      ...baseHousehold,
      excludedIngredientIds: ["herb_coriander_leaves"],
    };
    const ctx = makeCtx([
      sku("sku_onion", "veg_onion"),
      sku("sku_cl", "herb_coriander_leaves"),
      sku("sku_cs", "herb_coriander_seed"),
    ]);

    const leavesRecipe: Recipe = {
      ...baseRecipe,
      ingredients: [ing("veg_onion", "main"), ing("herb_coriander_leaves", "garnish")],
    };
    const r1 = evaluateRecipe(leavesRecipe, household, "dinner", ctx, emptyPantry, {});
    expect(r1.eligible).toBe(false);
    expect(r1.hardFailures).toContain("EXCLUDED_INGREDIENT_herb_coriander_leaves");

    const seedRecipe: Recipe = {
      ...baseRecipe,
      ingredients: [ing("veg_onion", "main"), ing("herb_coriander_seed", "main")],
    };
    const r2 = evaluateRecipe(seedRecipe, household, "dinner", ctx, emptyPantry, {});
    expect(r2.eligible).toBe(true);
    expect(r2.hardFailures).toEqual([]);
  });

  it("AT-36: a cheaper substitute SKU containing the household allergen is never offered", () => {
    const recipe: Recipe = {
      ...baseRecipe,
      ingredients: [
        ing("veg_onion", "main"),
        ing("cond_ajika", "sauce", { substituteGroup: "ajika" }),
      ],
    };
    const household: Household = { ...baseHousehold, allergens: ["walnut"] };
    const ctx = makeCtx([
      sku("sku_onion", "veg_onion"),
      sku("sku_ajika_cheap", "cond_ajika", ["walnut"]), // cheaper, but has the allergen
      sku("sku_ajika_safe", "cond_ajika", []),
    ]);

    const r = evaluateRecipe(recipe, household, "dinner", ctx, emptyPantry, {});

    expect(r.eligible).toBe(true);
    const safe = r.safeSkuIdsByIngredient["cond_ajika"] ?? [];
    expect(safe).toContain("sku_ajika_safe");
    expect(safe).not.toContain("sku_ajika_cheap");
  });

  it("vegetarian household rejects chakhokhbili with DIET_CONFLICT_VEGETARIAN", () => {
    const recipe: Recipe = {
      ...baseRecipe,
      slug: "chakhokhbili",
      ingredients: [ing("meat_chicken", "main"), ing("veg_tomato", "main")],
    };
    const household: Household = { ...baseHousehold, diet: "vegetarian" };
    const ctx = makeCtx([sku("sku_chicken", "meat_chicken"), sku("sku_tomato", "veg_tomato")]);

    const r = evaluateRecipe(recipe, household, "dinner", ctx, emptyPantry, {});

    expect(r.eligible).toBe(false);
    expect(r.hardFailures).toContain("DIET_CONFLICT_VEGETARIAN");
  });
});
