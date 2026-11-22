import { describe, it, expect } from "vitest";
import { findSwapCandidates } from "./swap";
import type { SwapRequest, SwapCookSlot } from "./swap";
import { getAffectedRecipes } from "./affected";
import type { Recipe } from "../recipes/schema";
import type { Sku, Offer } from "../types";
import type { SuitabilityContext } from "../suitability/evaluate";

const NOW = new Date("2026-11-22T10:00:00Z");
const BRANCH = "branch1";

type Ing = { id: string; qty: number; unit?: "g" | "kg" | "pcs"; optional?: boolean };

function makeRecipe(id: string, ingredients: Ing[], baseServings = 2): Recipe {
  return {
    id, slug: id, revision: 1, status: "PUBLISHED",
    title_ka: `${id}_ka`, title_en: `${id}_en`,
    cuisine: "georgian", dishType: "main", mealSlots: ["lunch", "dinner"],
    baseServings, activeMin: 20, totalMin: 30, equipment: { required: [] },
    ingredients: ingredients.map((i) => ({
      ingredientId: i.id, qty: i.qty, unit: i.unit ?? "g",
      component: "main" as const, optional: i.optional ?? false,
    })),
    steps: [], declaredAllergens: [], dietTags: [], fridgeDays: 3, reheat: true,
    source: "test", license: "test", reviewedBy: null, reviewedAt: null,
  };
}

const INGS = ["onion", "coriander", "walnut", "beans", "rice"] as const;

const sku = (ing: string): Sku => ({
  id: `sku_${ing}`, ingredient_id: ing, brand: null, name: ing, net_amount: 500, unit: "g",
  sold_by: "pack", sale_increment: 1, allergens: [], allergen_status: "known", active: true,
});
const offer = (ing: string): Offer => ({
  id: `off_${ing}`, sku_id: `sku_${ing}`, branch_id: BRANCH, channel: "IN_STORE", price_tetri: 100,
  source: "manual_observation", observed_at: NOW.toISOString(), valid_until: null, state: "ACTIVE",
});

const context: SuitabilityContext = {
  ingredients: new Map(INGS.map((i) => [i, { allergens: [], category: "vegetable" as const }])),
  skusByIngredient: new Map(INGS.map((i) => [i, [sku(i)]])),
};

const household = {
  allergens: [] as string[], excludedIngredientIds: [] as string[], diet: "none" as const,
  servings: 2, adults: 2, children: 0, equipment: [] as string[], hasFridge: true,
};

// Plan: Mon lunch pkhali (coriander 30g @ 2 base), Tue dinner lobio (coriander 20g + beans), Wed lunch pilaf (rice)
const pkhali = makeRecipe("pkhali", [{ id: "walnut", qty: 100 }, { id: "coriander", qty: 30 }]);
const lobio = makeRecipe("lobio", [{ id: "beans", qty: 300 }, { id: "coriander", qty: 20 }]);
const pilaf = makeRecipe("pilaf", [{ id: "rice", qty: 200 }, { id: "coriander", qty: 5, optional: true }]);
// Candidates
const onionSoup = makeRecipe("onion_soup", [{ id: "onion", qty: 300 }]);
const walnutRice = makeRecipe("walnut_rice", [{ id: "walnut", qty: 50 }, { id: "rice", qty: 150 }]);
const corianderSalad = makeRecipe("coriander_salad", [{ id: "coriander", qty: 50 }]);
const garnished = makeRecipe("garnished", [{ id: "beans", qty: 100 }, { id: "coriander", qty: 5, optional: true }]);

const cookSlots: SwapCookSlot[] = [
  { id: "c1", date: "2026-11-23", mealType: "lunch", recipe: pkhali, servings: 4, eatenAs: ["lunch"], feeds: ["2026-11-23", "2026-11-24"] },
  { id: "c2", date: "2026-11-24", mealType: "dinner", recipe: lobio, servings: 2 },
  { id: "c3", date: "2026-11-25", mealType: "lunch", recipe: pilaf, servings: 2 },
];

function req(overrides: Partial<SwapRequest> = {}): SwapRequest {
  return {
    slotKey: "c1", cookSlots, dates: ["2026-11-23", "2026-11-24", "2026-11-25"],
    mealTypes: ["lunch", "dinner"], household,
    recipes: [pkhali, lobio, pilaf, onionSoup, walnutRice, corianderSalad, garnished],
    context, pantryBatches: [], catalog: { skus: INGS.map(sku), offers: INGS.map(offer) },
    branchId: BRANCH, now: NOW, ...overrides,
  };
}

const ids = (r: SwapRequest) => findSwapCandidates(r).map((c) => c.recipe.id).sort();

describe("T1: getAffectedRecipes", () => {
  const affected = getAffectedRecipes({ cookSlots }, "coriander");

  it("returns every slot whose recipe demands the ingredient, in plan order", () => {
    expect(affected.map((a) => a.slotKey)).toEqual(["c1", "c2"]);
  });

  it("carries recipe name, day and meal type", () => {
    expect(affected[0]).toMatchObject({
      recipeId: "pkhali", recipeTitle_ka: "pkhali_ka", recipeTitle_en: "pkhali_en",
      date: "2026-11-23", mealType: "lunch", eatenAs: ["lunch"], feeds: ["2026-11-23", "2026-11-24"],
    });
    expect(affected[1]).toMatchObject({ date: "2026-11-24", mealType: "dinner", eatenAs: ["dinner"], feeds: ["2026-11-24"] });
  });

  it("scales quantity by servings / baseServings, in base units", () => {
    expect(affected[0]).toMatchObject({ qty: 60, unit: "g" }); // 30g × 4/2
    expect(affected[1]).toMatchObject({ qty: 20, unit: "g" });
  });

  it("skips optional uses (they put nothing on the grocery list)", () => {
    expect(affected.find((a) => a.recipeId === "pilaf")).toBeUndefined();
  });

  it("converts kg to g and falls back to date|mealType when the slot has no id", () => {
    const kgRecipe = makeRecipe("kg_dish", [{ id: "rice", qty: 0.5, unit: "kg" }], 1);
    const out = getAffectedRecipes(
      { cookSlots: [{ date: "2026-11-26", mealType: "dinner", recipe: kgRecipe, servings: 3 }] },
      "rice",
    );
    expect(out).toEqual([expect.objectContaining({ slotKey: "2026-11-26|dinner", qty: 1500, unit: "g" })]);
  });

  it("returns an empty list for an ingredient no recipe uses", () => {
    expect(getAffectedRecipes({ cookSlots }, "onion")).toEqual([]);
  });
});

describe("T2: findSwapCandidates with excludeIngredients", () => {
  it("without exclusions, coriander recipes are candidates", () => {
    expect(ids(req())).toContain("coriander_salad");
  });

  it("filters out every recipe containing the excluded ingredient, optional uses included", () => {
    const out = ids(req({ excludeIngredients: ["coriander"] }));
    expect(out).toEqual(["onion_soup", "walnut_rice"]);
  });

  it("an empty exclude list changes nothing", () => {
    expect(ids(req({ excludeIngredients: [] }))).toEqual(ids(req()));
  });
});

describe("T3: multiple excluded ingredients", () => {
  it("only recipes free of ALL excluded ingredients remain", () => {
    expect(ids(req({ excludeIngredients: ["coriander", "walnut"] }))).toEqual(["onion_soup"]);
  });

  it("order of the exclude list does not matter", () => {
    expect(ids(req({ excludeIngredients: ["walnut", "coriander"] }))).toEqual(["onion_soup"]);
  });
});

describe("T4: nothing left after exclusion", () => {
  it("returns an empty array instead of relaxing the filter", () => {
    expect(findSwapCandidates(req({ excludeIngredients: ["coriander", "walnut", "onion"] }))).toEqual([]);
  });

  it("stays empty even when every recipe in the library is excluded", () => {
    expect(findSwapCandidates(req({ excludeIngredients: [...INGS] }))).toEqual([]);
  });
});
