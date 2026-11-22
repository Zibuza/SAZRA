import type { Recipe, RecipeIngredient } from "../../src/recipes/schema";
import type { Sku, Offer, IngredientCategory } from "../../src/types";
import type { SuitabilityContext } from "../../src/suitability/evaluate";
import type { GeneratePlansRequest } from "../../src/planner/search";

type Ing = [id: string, qty: number, unit?: RecipeIngredient["unit"]];

export function fx(id: string, o: Partial<Recipe> & { ings?: Ing[] }): Recipe {
  const { ings = [["rice", 200]], ...rest } = o;
  return {
    id, slug: id, revision: 1, status: "PUBLISHED", title_ka: id, title_en: id,
    cuisine: "georgian", dishType: "main", mealSlots: ["dinner"], baseServings: 4,
    activeMin: 20, totalMin: 40, equipment: { required: [] },
    ingredients: ings.map(([ingredientId, qty, unit = "g"]) => ({
      ingredientId, qty, unit, optional: false, component: "main" as const,
    })),
    steps: [{ n: 1, text_ka: "s", text_en: "s", ingredientRefs: [] }],
    declaredAllergens: [], dietTags: [], fridgeDays: 3, reheat: true,
    source: "test", license: "test", reviewedBy: "test", reviewedAt: "2026-01-01",
    ...rest,
  };
}

const B = ["breakfast"];
const LD = ["lunch", "dinner"];
const D = ["dinner"];
const ANY = ["breakfast", "lunch", "dinner"];

/** 10 fixture recipes: 2 breakfast-only, 3 lunch/dinner, 2 dinner-only, 3 any-slot */
export const FIXTURES: Recipe[] = [
  fx("bf_eggs", { mealSlots: B, cuisine: "international", protein: "eggs", activeMin: 10, ings: [["egg", 4, "pcs"], ["butter", 20]] }),
  fx("bf_mchadi", { mealSlots: B, cuisine: "georgian", protein: "dairy", activeMin: 15, ings: [["cornflour", 300], ["cheese", 150]] }),
  fx("ld_lobio", { mealSlots: LD, cuisine: "georgian", protein: "legumes", activeMin: 25, seasons: ["autumn", "winter"], ings: [["beans", 400], ["onion", 150]] }),
  fx("ld_chicken_rice", { mealSlots: LD, cuisine: "international", protein: "chicken", activeMin: 30, ings: [["chicken", 500], ["rice", 300], ["onion", 100]] }),
  fx("ld_pilaf", { mealSlots: LD, cuisine: "international", protein: "legumes", activeMin: 20, ings: [["rice", 400], ["lentils", 200], ["onion", 100]] }),
  fx("dn_chakhokhbili", { mealSlots: D, cuisine: "georgian", protein: "chicken", activeMin: 45, ings: [["chicken", 800], ["tomato", 400], ["onion", 200]] }),
  fx("dn_khachapuri", { mealSlots: D, cuisine: "georgian", protein: "dairy", activeMin: 60, equipment: { required: ["oven"] }, ings: [["flour", 500], ["cheese", 400], ["egg", 2, "pcs"]] }),
  fx("any_salad", { mealSlots: ANY, cuisine: "international", protein: "none", activeMin: 5, noCook: true, seasons: ["summer"], ings: [["tomato", 400], ["cucumber", 300]] }),
  fx("any_omelette", { mealSlots: ANY, cuisine: "international", protein: "eggs", activeMin: 10, ings: [["egg", 6, "pcs"], ["cheese", 100]] }),
  fx("any_bean_soup", { mealSlots: ANY, cuisine: "georgian", protein: "legumes", activeMin: 35, seasons: ["autumn", "winter"], ings: [["beans", 300], ["onion", 100], ["tomato", 200]] }),
];

/** id, ingredient, net amount, unit, price in tetri */
const CATALOG_ROWS: [string, string, number, Sku["unit"], number, IngredientCategory][] = [
  ["sku-egg10", "egg", 10, "pcs", 450, "other"],
  ["sku-butter", "butter", 200, "g", 600, "dairy"],
  ["sku-cornflour", "cornflour", 1000, "g", 250, "grain"],
  ["sku-cheese", "cheese", 500, "g", 900, "dairy"],
  ["sku-beans", "beans", 1000, "g", 500, "legume"],
  ["sku-onion", "onion", 1000, "g", 150, "vegetable"],
  ["sku-chicken", "chicken", 1000, "g", 1200, "meat"],
  ["sku-rice1k", "rice", 1000, "g", 300, "grain"],
  ["sku-rice500", "rice", 500, "g", 200, "grain"],
  ["sku-lentils", "lentils", 1000, "g", 450, "legume"],
  ["sku-tomato", "tomato", 1000, "g", 400, "vegetable"],
  ["sku-flour", "flour", 2000, "g", 300, "grain"],
  ["sku-cucumber", "cucumber", 1000, "g", 350, "vegetable"],
];

export const SKUS: Sku[] = CATALOG_ROWS.map(([id, ing, amount, unit]) => ({
  id, ingredient_id: ing, brand: "t", name: id, net_amount: amount, unit,
  sold_by: "pack", sale_increment: 1, allergens: [], allergen_status: "known", active: true,
}));

export const OFFERS: Offer[] = CATALOG_ROWS.map(([id, , , , price]) => ({
  id: `o-${id}`, sku_id: id, branch_id: "b1", channel: "IN_STORE", price_tetri: price,
  source: "manual_observation", observed_at: "2026-11-21T10:00:00Z", valid_until: null, state: "ACTIVE",
}));

export function makeContext(extraAllergens: Record<string, string[]> = {}): SuitabilityContext {
  const ingredients = new Map<string, { allergens: string[]; category: IngredientCategory }>();
  const skusByIngredient = new Map<string, Sku[]>();
  for (const [, ing, , , , category] of CATALOG_ROWS) {
    ingredients.set(ing, { allergens: extraAllergens[ing] ?? [], category });
  }
  ingredients.set("walnut", { allergens: ["walnut"], category: "other" });
  for (const s of SKUS) {
    skusByIngredient.set(s.ingredient_id, [...(skusByIngredient.get(s.ingredient_id) ?? []), s]);
  }
  return { ingredients, skusByIngredient };
}

export const WEEK = ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29"];

export const HOUSEHOLD: GeneratePlansRequest["household"] = {
  adults: 2, children: 0, hasFridge: true, allergens: [], excludedIngredientIds: [],
  diet: "none", servings: 2, equipment: ["stovetop", "oven"],
};

export function planRequest(o: Partial<GeneratePlansRequest> = {}): GeneratePlansRequest {
  return {
    dates: WEEK, mealTypes: ["breakfast", "lunch", "dinner"], household: HOUSEHOLD,
    recipes: FIXTURES, context: makeContext(), pantryBatches: [],
    catalog: { skus: SKUS, offers: OFFERS }, branchId: "b1",
    now: new Date("2026-11-22T12:00:00Z"), budgetTetri: 500_00, contingencyTetri: 0,
    ...o,
  };
}

/** n recipes cloned from the fixtures with distinct ids and varied cuisines/times */
export function manyRecipes(n: number): Recipe[] {
  const cuisines = ["georgian", "international", "turkish", "italian", "asian"];
  const out: Recipe[] = [];
  for (let i = 0; i < n; i++) {
    const base = FIXTURES[i % FIXTURES.length]!;
    out.push({
      ...base, id: `${base.id}_${i}`, slug: `${base.slug}_${i}`,
      cuisine: cuisines[i % cuisines.length]!,
      activeMin: 5 + ((i * 7) % 56),
    });
  }
  return out;
}
