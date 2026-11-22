import { describe, it, expect } from "vitest";
import { cheapestPacks } from "./packs";
import type { Sku } from "../types";
import type { PricedOption } from "./packs";

function makeSku(
  id: string,
  net_amount: number,
  unit: "g" | "ml" | "pcs",
  sold_by: "pack" | "weight",
  sale_increment: number,
): Sku {
  return {
    id,
    ingredient_id: "test",
    brand: null,
    name: id,
    net_amount,
    unit,
    sold_by,
    sale_increment,
    allergens: [],
    allergen_status: "known",
    active: true,
  };
}

function opt(sku: Sku, priceTetri: number): PricedOption {
  return { sku, priceTetri };
}

// AT-18: need 700 g rice, 500 g packs at 4.20 GEL (420 tetri)
it("AT-18: 2 × 500 g packs cover 700 g at 840 tetri", () => {
  const sku = makeSku("rice-500g", 500, "g", "pack", 1);
  const result = cheapestPacks(700, [opt(sku, 420)]);
  expect(result.status).toBe("PRICED");
  if (result.status !== "PRICED") return;
  expect((result as import("./packs").PackSolution).totalTetri).toBe(840);
  const lines = (result as { lines: Array<{ skuId: string; packCount: number }> }).lines;
  expect(lines).toHaveLength(1);
  expect(lines[0]!.packCount).toBe(2);
});

// AT-19: need 3 eggs, only a 10-egg pack
it("AT-19: 3 eggs needed, buys the full 10-pack", () => {
  const sku = makeSku("egg-10pk", 10, "pcs", "pack", 1);
  const result = cheapestPacks(3, [opt(sku, 500)]);
  expect(result.status).toBe("PRICED");
  if (result.status !== "PRICED") return;
  const lines = (result as { lines: Array<{ skuId: string; packCount: number; lineTetri: number }> }).lines;
  expect(lines[0]!.packCount).toBe(1);
  expect(lines[0]!.lineTetri).toBe(500);
});

// AT-20: pack shrinks from 1 kg to 900 g; need 1000 g → buys 2 × 900 g
it("AT-20: 1000 g needed, 900 g packs → 2 packs (no phantom 1 kg)", () => {
  const sku = makeSku("rice-900g", 900, "g", "pack", 1);
  const result = cheapestPacks(1000, [opt(sku, 400)]);
  expect(result.status).toBe("PRICED");
  if (result.status !== "PRICED") return;
  const lines = (result as { lines: Array<{ packCount: number }> }).lines;
  expect(lines[0]!.packCount).toBe(2);
});

// Mixed sizes: need 1100 g, 400 g @ 300 tetri and 1 kg @ 650 tetri
// Options: 3×400 g = 900, 1 kg+400 g = 950, 2×1 kg = 1300 → cheapest is 3×400 g
it("mixed sizes 1100 g: 3 × 400 g (900 tetri) beats 1 kg + 400 g (950)", () => {
  const s400 = makeSku("flour-400g", 400, "g", "pack", 1);
  const s1kg = makeSku("flour-1kg", 1000, "g", "pack", 1);
  const result = cheapestPacks(1100, [opt(s400, 300), opt(s1kg, 650)]);
  expect(result.status).toBe("PRICED");
  if (result.status !== "PRICED") return;
  expect((result as import("./packs").PackSolution).totalTetri).toBe(900);
});

// Same packs, 900 g needed: 1 kg (650) cheaper than 3 × 400 g (900)
it("mixed sizes 900 g: 1 × 1 kg (650 tetri) beats 3 × 400 g (900)", () => {
  const s400 = makeSku("flour-400g", 400, "g", "pack", 1);
  const s1kg = makeSku("flour-1kg", 1000, "g", "pack", 1);
  const result = cheapestPacks(900, [opt(s400, 300), opt(s1kg, 650)]);
  expect(result.status).toBe("PRICED");
  if (result.status !== "PRICED") return;
  expect((result as import("./packs").PackSolution).totalTetri).toBe(650);
});

// AT-21: loose tomatoes at 3.50 GEL/kg (350 tetri/1000 g), need 800 g, increment 50 g
it("AT-21: weight-sold tomatoes 800 g → expected 280 tetri with 10% range", () => {
  const sku = makeSku("tomato-loose", 1000, "g", "weight", 50);
  const result = cheapestPacks(800, [opt(sku, 350)]);
  expect(result.status).toBe("PRICED");
  if (result.status !== "PRICED") return;
  const w = result as { expectedTetri: number; minTetri: number; maxTetri: number };
  expect(w.expectedTetri).toBe(280);
  expect(w.minTetri).toBe(252);
  expect(w.maxTetri).toBe(308);
});

// No priced option: returns null price and status UNKNOWN, never 0
it("no options → UNKNOWN status, totalTetri null", () => {
  const result = cheapestPacks(500, []);
  expect(result.status).toBe("UNKNOWN");
  expect((result as import("./packs").UnknownSolution).totalTetri).toBeNull();
});
