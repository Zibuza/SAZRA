import { describe, it, expect } from "vitest";
import { findSwapCandidates } from "./swap";
import type { SwapCookSlot, SwapRequest } from "./swap";
import type { Recipe } from "../recipes/schema";
import type { Sku, Offer } from "../types";
import type { SuitabilityContext } from "../suitability/evaluate";

const NOW = new Date("2026-11-22T10:00:00Z");
const SAT = "2026-11-28";
const SUN = "2026-11-29";
const MON = "2026-11-30";

function r(id: string, ing: string, o: Partial<Recipe> = {}): Recipe {
  return {
    id, slug: id, revision: 1, status: "PUBLISHED", title_ka: id, title_en: id, cuisine: "georgian",
    dishType: "main", mealSlots: ["dinner"], baseServings: 2, activeMin: 30, totalMin: 40,
    equipment: { required: [] },
    ingredients: [{ ingredientId: ing, qty: 200, unit: "g", component: "main", optional: false }],
    steps: [], declaredAllergens: [], dietTags: [], fridgeDays: 3, reheat: true,
    source: "t", license: "t", reviewedBy: null, reviewedAt: null, ...o,
  };
}

const INGS = ["beef", "beans", "rice", "oats", "greens"];
const skus: Sku[] = INGS.map((i) => ({
  id: `sku_${i}`, ingredient_id: i, brand: null, name: i, net_amount: 300, unit: "g", sold_by: "pack",
  sale_increment: 1, allergens: [], allergen_status: "known", active: true,
}));
const offers: Offer[] = INGS.map((i) => ({
  id: `off_${i}`, sku_id: `sku_${i}`, branch_id: "b", channel: "IN_STORE", price_tetri: 100,
  source: "manual_observation", observed_at: NOW.toISOString(), valid_until: null, state: "ACTIVE",
}));
const context: SuitabilityContext = {
  ingredients: new Map(INGS.map((i) => [i, { allergens: [], category: "other" as const }])),
  skusByIngredient: new Map(INGS.map((i, k) => [i, [skus[k]!]])),
};
const household = {
  allergens: [] as string[], excludedIngredientIds: [] as string[], diet: "none" as const,
  servings: 2, adults: 2, children: 0, equipment: [] as string[], hasFridge: true,
};

const stew = r("stew", "beef");
const pilaf = r("pilaf", "rice");
const lobio = r("lobio", "beans");
const shortKeep = r("short_keep", "beans", { fridgeDays: 1 });
const lunchOnly = r("lunch_only", "beans", { mealSlots: ["lunch"] });
const oats = r("oats", "oats", { mealSlots: ["breakfast"], activeMin: 10 });
const slowPorridge = r("slow_porridge", "oats", { mealSlots: ["breakfast"], activeMin: 40 });
const salad = r("salad", "greens", { mealSlots: ["breakfast", "dinner"], noCook: true, activeMin: 5 });

/** Saturday cooks two dinner batches: stew (Sat+Sun, 4 servings) and pilaf (Mon, 2 servings) */
const satSlots: SwapCookSlot[] = [
  { id: `${SAT}:stew`, date: SAT, mealType: "dinner", recipe: stew, servings: 4, feeds: [SAT, SUN], eatenAs: ["dinner"], type: "fresh" },
  { id: `${SAT}:pilaf`, date: SAT, mealType: "dinner", recipe: pilaf, servings: 2, feeds: [MON], eatenAs: ["dinner"], type: "fresh" },
];

function req(o: Partial<SwapRequest> = {}): SwapRequest {
  return {
    slotKey: `${SAT}:pilaf`, cookSlots: satSlots, dates: [SAT, SUN, MON], mealTypes: ["dinner"], household,
    recipes: [stew, pilaf, lobio, shortKeep, lunchOnly, oats, slowPorridge, salad], context,
    pantryBatches: [], catalog: { skus, offers }, branchId: "b", now: NOW, ...o,
  };
}
const ids = (rq: SwapRequest) => findSwapCandidates(rq).map((c) => c.recipe.id);
const line = (c: ReturnType<typeof findSwapCandidates>[number], ing: string) => c.basket.lines.find((l) => l.ingredientId === ing);

describe("swap on meal-prep batches", () => {
  it("S1: slot id picks one of two batches sharing a cooking day and meal type", () => {
    const pilafSwap = findSwapCandidates(req()).find((c) => c.recipe.id === "lobio")!;
    expect(line(pilafSwap, "beef")).toBeDefined(); // stew batch untouched
    expect(line(pilafSwap, "rice")).toBeUndefined(); // pilaf replaced
    expect(ids(req())).not.toContain("pilaf");

    const stewSwap = findSwapCandidates(req({ slotKey: `${SAT}:stew` })).find((c) => c.recipe.id === "lobio")!;
    expect(line(stewSwap, "beef")).toBeUndefined();
    expect(line(stewSwap, "rice")).toBeDefined();
    expect(ids(req({ slotKey: `${SAT}:stew` }))).not.toContain("stew");
  });

  it("S2: prices the batch at its scaled servings, so leftovers are bought once", () => {
    const stewSwap = findSwapCandidates(req({ slotKey: `${SAT}:stew` })).find((c) => c.recipe.id === "lobio")!;
    // lobio replaces a 4-serving batch: 200 g per 2 servings x 2 = 400 g of beans -> two 300 g packs
    expect(line(stewSwap, "beans")!.packCount).toBe(2);
    expect(line(stewSwap, "rice")!.packCount).toBe(1); // pilaf, 2 servings = 200 g
  });

  it("S3: a replacement must keep in the fridge until the last day the batch feeds", () => {
    // stew cooked Sat feeds Sat+Sun: needs fridgeDays >= 1; pilaf cooked Sat feeds Mon: needs >= 2
    expect(ids(req({ slotKey: `${SAT}:stew` }))).toContain("short_keep");
    expect(ids(req())).not.toContain("short_keep");
  });

  it("S4: a replacement must fit every meal type the batch is eaten as", () => {
    const mixed: SwapCookSlot[] = [{ ...satSlots[0]!, mealType: "lunch", eatenAs: ["lunch", "dinner"] }];
    const rq = req({ slotKey: `${SAT}:stew`, cookSlots: mixed, mealTypes: ["lunch", "dinner"] });
    expect(ids(rq)).not.toContain("lunch_only");
    expect(ids(rq)).not.toContain("lobio"); // dinner-only
  });

  it("S5: a quick slot (made on a non-cooking day) only takes quick replacements", () => {
    const quick: SwapCookSlot[] = [
      { id: `${SUN}:oats`, date: SUN, mealType: "breakfast", recipe: oats, servings: 2, feeds: [SUN], eatenAs: ["breakfast"], type: "quick" },
    ];
    const got = ids(req({ slotKey: `${SUN}:oats`, cookSlots: quick, mealTypes: ["breakfast"] }));
    expect(got).toContain("salad");
    expect(got).not.toContain("slow_porridge");
  });

  it("S6: legacy date|mealType key still works for slots without ids", () => {
    const legacy: SwapCookSlot[] = [{ date: SAT, mealType: "dinner", recipe: stew, servings: 2 }];
    expect(ids(req({ slotKey: `${SAT}|dinner`, cookSlots: legacy }))).toContain("lobio");
  });

  it("unknown slot key returns no candidates", () => {
    expect(findSwapCandidates(req({ slotKey: "nope" }))).toEqual([]);
  });
});
