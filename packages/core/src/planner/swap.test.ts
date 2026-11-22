import { describe, it, expect } from "vitest";
import { findSwapCandidates } from "./swap";
import type { SwapRequest } from "./swap";
import type { CookSlot } from "./slots";
import type { Recipe } from "../recipes/schema";
import type { Sku, Offer } from "../types";
import type { Catalog } from "../pricing/basket";
import type { SuitabilityContext } from "../suitability/evaluate";

// ---------------------------------------------------------------------------
// Minimal fixtures
// ---------------------------------------------------------------------------

const NOW = new Date("2026-11-22T10:00:00Z");
const BRANCH = "branch1";
const FUTURE = new Date("2027-06-01");

function makeRecipe(id: string, ingredients: { id: string; qty: number }[]): Recipe {
  return {
    id,
    slug: id,
    revision: 1,
    status: "PUBLISHED",
    title_ka: id,
    title_en: id,
    cuisine: "georgian",
    dishType: "main",
    mealSlots: ["lunch"],
    baseServings: 2,
    activeMin: 20,
    totalMin: 30,
    equipment: { required: [] },
    ingredients: ingredients.map((i) => ({
      ingredientId: i.id,
      qty: i.qty,
      unit: "g" as const,
      component: "main" as const,
      optional: false,
    })),
    steps: [],
    declaredAllergens: [],
    dietTags: [],
    fridgeDays: 2,
    reheat: true,
    source: "test",
    license: "test",
    reviewedBy: null,
    reviewedAt: null,
  };
}

// Recipes
// Thursday slot: pasta (300g onion + 200g pasta)
// Friday slot:   other (200g onion)
// Candidates:    beanStew (200g onion + 200g beans), soup (100g onion + 100g beans)
const pasta = makeRecipe("pasta", [{ id: "onion", qty: 300 }, { id: "pasta_ing", qty: 200 }]);
const beanStew = makeRecipe("bean_stew", [{ id: "onion", qty: 200 }, { id: "beans", qty: 200 }]);
const other = makeRecipe("other", [{ id: "onion", qty: 200 }]);
const soup = makeRecipe("soup", [{ id: "onion", qty: 100 }, { id: "beans", qty: 100 }]);

// SKUs: onion 300g packs (100 tetri), pasta 500g packs (100 tetri), beans 400g packs (80 tetri)
const skus: Sku[] = [
  { id: "sku_onion", ingredient_id: "onion", brand: null, name: "Onion 300g", net_amount: 300, unit: "g", sold_by: "pack", sale_increment: 1, allergens: [], allergen_status: "known", active: true },
  { id: "sku_pasta", ingredient_id: "pasta_ing", brand: null, name: "Pasta 500g", net_amount: 500, unit: "g", sold_by: "pack", sale_increment: 1, allergens: [], allergen_status: "known", active: true },
  { id: "sku_beans", ingredient_id: "beans", brand: null, name: "Beans 400g", net_amount: 400, unit: "g", sold_by: "pack", sale_increment: 1, allergens: [], allergen_status: "known", active: true },
];

const offers: Offer[] = [
  { id: "off_onion", sku_id: "sku_onion", branch_id: BRANCH, channel: "IN_STORE", price_tetri: 100, source: "manual_observation", observed_at: NOW.toISOString(), valid_until: null, state: "ACTIVE" },
  { id: "off_pasta", sku_id: "sku_pasta", branch_id: BRANCH, channel: "IN_STORE", price_tetri: 100, source: "manual_observation", observed_at: NOW.toISOString(), valid_until: null, state: "ACTIVE" },
  { id: "off_beans", sku_id: "sku_beans", branch_id: BRANCH, channel: "IN_STORE", price_tetri: 80, source: "manual_observation", observed_at: NOW.toISOString(), valid_until: null, state: "ACTIVE" },
];

const catalog: Catalog = { skus, offers };

const context: SuitabilityContext = {
  ingredients: new Map([
    ["onion", { allergens: [], category: "vegetable" }],
    ["pasta_ing", { allergens: [], category: "grain" }],
    ["beans", { allergens: [], category: "legume" }],
  ]),
  skusByIngredient: new Map([
    ["onion", [skus[0]!]],
    ["pasta_ing", [skus[1]!]],
    ["beans", [skus[2]!]],
  ]),
};

const household = {
  allergens: [] as string[],
  excludedIngredientIds: [] as string[],
  diet: "none" as const,
  servings: 2,
  adults: 2,
  children: 0,
  equipment: [] as string[],
  hasFridge: true,
};

// Thursday 2026-11-19, Friday 2026-11-20
const cookSlots: CookSlot[] = [
  { date: "2026-11-19", mealType: "lunch", recipe: pasta, servings: 2 },
  { date: "2026-11-20", mealType: "lunch", recipe: other, servings: 2 },
];

// ---------------------------------------------------------------------------
// AT-37: swap Thursday pasta for bean stew, shared onion pack kept, cart diff correct
// ---------------------------------------------------------------------------
// Basket A (before swap):
//   onion: 300(pasta) + 200(other) = 500g → ceil(500/300)=2 packs × 100 = 200
//   pasta: 200g → 1 pack × 100 = 100
//   Total A: 300 tetri
//
// Basket B (Thursday = bean_stew):
//   onion: 200(bean_stew) + 200(other) = 400g → ceil(400/300)=2 packs × 100 = 200  ← shared pack kept
//   beans: 200g → 1 pack × 80 = 80
//   Total B: 280 tetri  → delta = -20
// ---------------------------------------------------------------------------
describe("AT-37: swap Thursday pasta → bean stew", () => {
  const req: SwapRequest = {
    slotKey: "2026-11-19|lunch",
    cookSlots,
    dates: ["2026-11-19", "2026-11-20"],
    mealTypes: ["lunch"],
    household,
    recipes: [pasta, beanStew, other, soup],
    context,
    pantryBatches: [],
    catalog,
    branchId: BRANCH,
    now: NOW,
  };

  it("returns bean stew as a candidate", () => {
    const candidates = findSwapCandidates(req);
    const hit = candidates.find((c) => c.recipe.id === "bean_stew");
    expect(hit).toBeDefined();
  });

  it("delta for bean stew swap is -20 tetri", () => {
    const candidates = findSwapCandidates(req);
    const hit = candidates.find((c) => c.recipe.id === "bean_stew")!;
    expect(hit.deltaTetri).toBe(-20);
  });

  it("shared onion pack kept: 2 packs after swap (Friday other still demands onion)", () => {
    const candidates = findSwapCandidates(req);
    const hit = candidates.find((c) => c.recipe.id === "bean_stew")!;
    const onionLine = hit.basket.lines.find((l) => l.ingredientId === "onion");
    expect(onionLine?.packCount).toBe(2);
  });

  it("pasta pack removed from basket after swap", () => {
    const candidates = findSwapCandidates(req);
    const hit = candidates.find((c) => c.recipe.id === "bean_stew")!;
    const pastaLine = hit.basket.lines.find((l) => l.ingredientId === "pasta_ing");
    expect(pastaLine).toBeUndefined();
  });

  it("current slot is excluded from candidates", () => {
    const candidates = findSwapCandidates(req);
    expect(candidates.find((c) => c.recipe.id === "pasta")).toBeUndefined();
  });

  it("returns at most 6 candidates", () => {
    const candidates = findSwapCandidates(req);
    expect(candidates.length).toBeLessThanOrEqual(6);
  });
});

// ---------------------------------------------------------------------------
// AT-38: undo restores recipe, packs and pantry reservations exactly
// ---------------------------------------------------------------------------
// With pantry = 250g onion:
//   Basket A: onion net=500-250=250g → 1 pack × 100 = 100; pasta=200g → 1 pack × 100 = 100 → 200 tetri
//   Basket B (bean_stew): onion net=400-250=150g → 1 pack × 100 = 100; beans=200g → 1 pack × 80 = 80 → 180 tetri
//   delta = 180 - 200 = -20
//   Undo = swap back to pasta from B: re-running with Thursday=pasta gives Basket A (200 tetri)
// ---------------------------------------------------------------------------
describe("AT-38: undo restores recipe, packs and pantry reservations exactly", () => {
  const pantryBatches = [
    { ingredientId: "onion", qty: 250, confirmed: true as const, expiresAt: FUTURE },
  ];

  const reqA: SwapRequest = {
    slotKey: "2026-11-19|lunch",
    cookSlots,
    dates: ["2026-11-19", "2026-11-20"],
    mealTypes: ["lunch"],
    household,
    recipes: [pasta, beanStew, other, soup],
    context,
    pantryBatches,
    catalog,
    branchId: BRANCH,
    now: NOW,
  };

  it("swap produces bean stew candidate with delta=-20 (pantry offsets onion)", () => {
    const candidates = findSwapCandidates(reqA);
    const hit = candidates.find((c) => c.recipe.id === "bean_stew")!;
    expect(hit).toBeDefined();
    expect(hit.deltaTetri).toBe(-20);
  });

  it("undo (re-swap to pasta) exactly restores basket A with pantry reservations", () => {
    // Apply swap: Plan B uses bean_stew on Thursday
    const swappedCookSlots: CookSlot[] = [
      { date: "2026-11-19", mealType: "lunch", recipe: beanStew, servings: 2 },
      { date: "2026-11-20", mealType: "lunch", recipe: other, servings: 2 },
    ];

    const reqB: SwapRequest = {
      ...reqA,
      slotKey: "2026-11-19|lunch",
      cookSlots: swappedCookSlots,
    };

    // Find candidates from Plan B (undo candidates include pasta)
    const candidatesFromB = findSwapCandidates(reqB);
    const pastaCandidate = candidatesFromB.find((c) => c.recipe.id === "pasta")!;
    expect(pastaCandidate).toBeDefined();

    // Undo basket must equal Plan A's basket total (200 tetri)
    expect(pastaCandidate.basket.knownSubtotalTetri).toBe(200);
  });

  it("pantry offsets onion demand: 1 pack in Plan A (250g pantry, 500g needed → net 250g)", () => {
    const candidatesA = findSwapCandidates(reqA);
    const beanHit = candidatesA.find((c) => c.recipe.id === "bean_stew")!;

    // Verify Plan A's basket indirectly: Plan B → undo → basket A
    const swappedCookSlots: CookSlot[] = [
      { date: "2026-11-19", mealType: "lunch", recipe: beanStew, servings: 2 },
      { date: "2026-11-20", mealType: "lunch", recipe: other, servings: 2 },
    ];
    const reqB: SwapRequest = { ...reqA, cookSlots: swappedCookSlots };
    const pastaCandidate = findSwapCandidates(reqB).find((c) => c.recipe.id === "pasta")!;

    // Plan A: onion net=250g → 1 pack; Plan B → undo must give same 1 pack
    const onionInUndo = pastaCandidate.basket.lines.find((l) => l.ingredientId === "onion");
    expect(onionInUndo?.packCount).toBe(1);

    // Plan B: bean stew basket has onion net=150g → 1 pack (but beanHit is from reqA's Plan B calc)
    const onionInB = beanHit.basket.lines.find((l) => l.ingredientId === "onion");
    expect(onionInB?.packCount).toBe(1);
  });
});
