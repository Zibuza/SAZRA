import { describe, it, expect } from "vitest";
import { priceBasket, diffBaskets } from "./basket";
import type { Demand, Catalog } from "./basket";
import type { Sku, Offer } from "../types";

const NOW = new Date("2024-01-10T12:00:00Z");

function sku(id: string, ingredientId: string, netAmount: number): Sku {
  return {
    id,
    ingredient_id: ingredientId,
    brand: null,
    name: id,
    net_amount: netAmount,
    unit: "g",
    sold_by: "pack",
    sale_increment: 1,
    allergens: [],
    allergen_status: "known",
    active: true,
  };
}

function offer(
  id: string,
  skuId: string,
  branchId: string,
  priceTetri: number,
  observedAt: string,
): Offer {
  return {
    id,
    sku_id: skuId,
    branch_id: branchId,
    channel: "IN_STORE",
    price_tetri: priceTetri,
    source: "manual_observation",
    observed_at: observedAt,
    valid_until: null,
    state: "ACTIVE",
  };
}

const RECENT = new Date(NOW.getTime() - 1 * 60 * 60 * 1000).toISOString(); // 1 h ago
const STALE_OBS = new Date(NOW.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString(); // 5 days ago

// AT-03 / AT-26: branch isolation
it("AT-03/AT-26: branch A never uses branch B offers for same SKU", () => {
  const s = sku("rice-500g", "rice", 500);
  const catalog: Catalog = {
    skus: [s],
    offers: [offer("o1", "rice-500g", "branch-B", 999, RECENT)],
  };
  const demands: Demand[] = [{ ingredientId: "rice", neededBaseUnits: 500, required: true }];
  const result = priceBasket(demands, catalog, "branch-A", NOW);
  expect(result.lines[0]!.status).toBe("UNKNOWN");
  expect(result.lines[0]!.lineTetri).toBeNull();
  expect(result.completeTotalTetri).toBeNull();
});

// AT-22: one mandatory line has no price
it("AT-22: one missing required line → completeTotalTetri null, knownSubtotalTetri sums the rest, coverage 17/18", () => {
  const skus: Sku[] = [];
  const offers: Offer[] = [];
  const demands: Demand[] = [];

  // 17 priced lines
  for (let i = 1; i <= 17; i++) {
    const skuId = `sku-${i}`;
    const ingId = `ing-${i}`;
    skus.push(sku(skuId, ingId, 100));
    offers.push(offer(`o${i}`, skuId, "branch-A", 100, RECENT));
    demands.push({ ingredientId: ingId, neededBaseUnits: 100, required: true });
  }
  // 1 unpriced required line
  skus.push(sku("sku-18", "ing-18", 100));
  demands.push({ ingredientId: "ing-18", neededBaseUnits: 100, required: true });
  // No offer for ing-18

  const catalog: Catalog = { skus, offers };
  const result = priceBasket(demands, catalog, "branch-A", NOW);

  expect(result.completeTotalTetri).toBeNull();
  expect(result.knownSubtotalTetri).toBe(17 * 100); // 17 × 1 pack × 100 tetri
  expect(result.coverage.pricedLines).toBe(17);
  expect(result.coverage.requiredLines).toBe(18);
});

// AT-23: STALE price excluded from verified total
it("AT-23: price observed 5 days ago is STALE → completeTotalTetri null", () => {
  const s = sku("rice-500g", "rice", 500);
  const catalog: Catalog = {
    skus: [s],
    offers: [offer("o1", "rice-500g", "branch-A", 410, STALE_OBS)],
  };
  const demands: Demand[] = [{ ingredientId: "rice", neededBaseUnits: 500, required: true }];
  const result = priceBasket(demands, catalog, "branch-A", NOW);

  expect(result.lines[0]!.status).toBe("STALE");
  expect(result.completeTotalTetri).toBeNull();
  // But we do know the price (old)
  expect(result.knownSubtotalTetri).toBe(410);
});

// AT-25: diffBaskets line delta, planned object unchanged
it("AT-25: rice 410 → 475 tetri, delta +65, planned unchanged", () => {
  const s = sku("rice-500g", "rice", 500);
  const catalog: Catalog = {
    skus: [s],
    offers: [offer("o1", "rice-500g", "branch-A", 410, RECENT)],
  };
  const demands: Demand[] = [{ ingredientId: "rice", neededBaseUnits: 500, required: true }];
  const planned = priceBasket(demands, catalog, "branch-A", NOW);

  // Simulate price increase
  const catalogNew: Catalog = {
    skus: [s],
    offers: [offer("o2", "rice-500g", "branch-A", 475, RECENT)],
  };
  const current = priceBasket(demands, catalogNew, "branch-A", NOW);

  const deltas = diffBaskets(planned, current);
  const riceDelta = deltas.find((d) => d.ingredientId === "rice")!;
  expect(riceDelta.deltaTetri).toBe(65);
  expect(riceDelta.plannedLineTetri).toBe(410);
  expect(riceDelta.currentLineTetri).toBe(475);

  // planned object is unchanged
  expect(planned.lines[0]!.lineTetri).toBe(410);
  expect(planned.completeTotalTetri).toBe(410);
});

// AT-64: null line never coerced to 0
it("AT-64: null lineTetri never appears as 0 in any sum", () => {
  const s = sku("rice-500g", "rice", 500);
  const catalog: Catalog = { skus: [s], offers: [] }; // no offers
  const demands: Demand[] = [{ ingredientId: "rice", neededBaseUnits: 500, required: true }];
  const result = priceBasket(demands, catalog, "branch-A", NOW);

  expect(result.lines[0]!.lineTetri).toBeNull();
  expect(result.knownSubtotalTetri).toBe(0); // 0 because no non-null lines, not coercion
  expect(result.completeTotalTetri).toBeNull();
  // Ensure the 0 in knownSubtotalTetri is from an empty sum, not from null coercion
  // by checking a mix: one known, one null
  const s2 = sku("oil-100ml", "oil", 100);
  s2.unit = "ml" as typeof s2.unit;
  const catalogMix: Catalog = {
    skus: [s, s2],
    offers: [offer("o1", "oil-100ml", "branch-A", 300, RECENT)],
  };
  const demands2: Demand[] = [
    { ingredientId: "rice", neededBaseUnits: 500, required: true },
    { ingredientId: "oil", neededBaseUnits: 100, required: false },
  ];
  const r2 = priceBasket(demands2, catalogMix, "branch-A", NOW);
  expect(r2.lines.find((l) => l.ingredientId === "rice")!.lineTetri).toBeNull();
  expect(r2.knownSubtotalTetri).toBe(300); // only oil, rice null not coerced
  expect(r2.completeTotalTetri).toBeNull(); // rice required and unpriced
});

// AT-67: non-food item excluded from food total, included in shopping total
it("AT-67: non-food item excluded from food total, included in shopping total", () => {
  const foodSku = sku("rice-500g", "rice", 500);
  const nonFoodSku = sku("bag-1", "shopping-bag", 1);
  nonFoodSku.unit = "pcs" as typeof nonFoodSku.unit;
  const catalog: Catalog = {
    skus: [foodSku, nonFoodSku],
    offers: [
      offer("o1", "rice-500g", "branch-A", 410, RECENT),
      offer("o2", "bag-1", "branch-A", 50, RECENT),
    ],
  };
  const demands: Demand[] = [
    { ingredientId: "rice", neededBaseUnits: 500, required: true, includeInFoodBudget: true },
    {
      ingredientId: "shopping-bag",
      neededBaseUnits: 1,
      required: true,
      includeInFoodBudget: false,
    },
  ];
  const result = priceBasket(demands, catalog, "branch-A", NOW);

  // Full shopping total includes both
  expect(result.completeTotalTetri).toBe(460); // 410 + 50

  // Food total excludes non-food
  expect(result.foodSubtotalTetri).toBe(410);

  // knownSubtotalTetri includes all
  expect(result.knownSubtotalTetri).toBe(460);
});
