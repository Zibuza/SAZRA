import { describe, it, expect } from "vitest";
import { computeSpending } from "./totals";
import type { BasketResult } from "../pricing/basket";
import type { ShoppingSessionState, ShoppingLineState } from "./session";

function makeBasket(
  lines: Array<{ id: string; lineTetri: number | null; packCount?: number }>,
  completeTotalTetri?: number | null,
): BasketResult {
  const total =
    completeTotalTetri !== undefined
      ? completeTotalTetri
      : lines.reduce<number | null>((acc, l) => {
          if (acc === null || l.lineTetri === null) return null;
          return acc + l.lineTetri;
        }, 0);
  return {
    lines: lines.map((l) => ({
      ingredientId: l.id,
      skuId: `sku_${l.id}`,
      packCount: l.packCount ?? 1,
      unitPriceTetri: l.lineTetri,
      lineTetri: l.lineTetri,
      status: "RECENT_OBSERVATION" as const,
      includeInFoodBudget: true,
    })),
    knownSubtotalTetri: lines.reduce((s, l) => s + (l.lineTetri ?? 0), 0),
    completeTotalTetri: total,
    foodSubtotalTetri: total,
    coverage: { pricedLines: lines.filter((l) => l.lineTetri !== null).length, requiredLines: lines.length },
  };
}

function makeSession(
  entries: Array<{ id: string; status: "pending" | "checked" | "not_available"; paidTetri?: number }>,
): ShoppingSessionState {
  const map = new Map<string, ShoppingLineState>();
  for (const e of entries) {
    map.set(e.id, {
      lineId: e.id,
      status: e.status,
      paidTetri: e.paidTetri ?? null,
      actualQuantity: null,
    });
  }
  return map;
}

describe("computeSpending", () => {
  it("AT-40: planned, current and paid are three distinct values", () => {
    const planned = makeBasket([
      { id: "a", lineTetri: 500 },
      { id: "b", lineTetri: 500 },
    ]);
    const current = makeBasket([
      { id: "a", lineTetri: 700 }, // price rose
      { id: "b", lineTetri: 500 },
    ]);
    const session = makeSession([
      { id: "a", status: "checked", paidTetri: 650 },
    ]);

    const result = computeSpending(planned, current, session);
    expect(result.plannedTotalTetri).toBe(1000);
    expect(result.currentTotalTetri).toBe(1200);
    expect(result.paidSoFarTetri).toBe(650);
    // all three distinct
    expect(result.plannedTotalTetri).not.toBe(result.currentTotalTetri);
    expect(result.currentTotalTetri).not.toBe(result.paidSoFarTetri);
  });

  it("AT-41: pack bought above quote raises paid; remaining unaffected", () => {
    const basket = makeBasket([
      { id: "a", lineTetri: 500 },
      { id: "b", lineTetri: 500 },
    ]);
    const session = makeSession([
      // Paid 600 for item A (above the 500 quote)
      { id: "a", status: "checked", paidTetri: 600 },
    ]);

    const result = computeSpending(basket, basket, session);
    expect(result.paidSoFarTetri).toBe(600);
    // remaining is item B's current price, unaffected by what was paid for A
    expect(result.remainingEstimateTetri).toBe(500);
  });

  it("AT-24/AT-25: reprice updates current; planned never changes", () => {
    const planned = makeBasket([{ id: "a", lineTetri: 1000 }]);
    const current = makeBasket([{ id: "a", lineTetri: 1200 }]); // after reprice

    const result = computeSpending(planned, current, new Map());
    expect(result.plannedTotalTetri).toBe(1000);
    expect(result.currentTotalTetri).toBe(1200);
    // planned is frozen — calling again with the same planned basket always returns 1000
    const result2 = computeSpending(planned, current, new Map());
    expect(result2.plannedTotalTetri).toBe(1000);
  });

  it("null price line makes remaining null, never zero", () => {
    const basket = makeBasket([
      { id: "a", lineTetri: 500 },
      { id: "b", lineTetri: null }, // unknown price
    ]);
    const result = computeSpending(basket, basket, new Map());
    expect(result.remainingEstimateTetri).toBeNull();
  });

  it("not_available line makes remaining null", () => {
    const basket = makeBasket([
      { id: "a", lineTetri: 500 },
      { id: "b", lineTetri: 400 },
    ]);
    const session = makeSession([
      { id: "b", status: "not_available" },
    ]);
    const result = computeSpending(basket, basket, session);
    expect(result.remainingEstimateTetri).toBeNull();
    // paid is still zero since nothing was bought
    expect(result.paidSoFarTetri).toBe(0);
  });

  it("pantry-covered lines (packCount=0) excluded from remaining", () => {
    const basket = makeBasket([
      { id: "a", lineTetri: 500, packCount: 1 },
      { id: "b", lineTetri: 400, packCount: 0 }, // at home
    ]);
    const result = computeSpending(basket, basket, new Map());
    // only item A contributes to remaining
    expect(result.remainingEstimateTetri).toBe(500);
  });

  it("checked lines excluded from remaining, paidTetri summed", () => {
    const basket = makeBasket([
      { id: "a", lineTetri: 500 },
      { id: "b", lineTetri: 400 },
      { id: "c", lineTetri: 300 },
    ]);
    const session = makeSession([
      { id: "a", status: "checked", paidTetri: 480 },
      { id: "b", status: "checked", paidTetri: 420 },
    ]);
    const result = computeSpending(basket, basket, session);
    expect(result.paidSoFarTetri).toBe(900);    // 480 + 420
    expect(result.remainingEstimateTetri).toBe(300); // only item C
  });

  it("lineDeltas reflect planned vs current differences", () => {
    const planned = makeBasket([
      { id: "a", lineTetri: 500 },
      { id: "b", lineTetri: 300 },
    ]);
    const current = makeBasket([
      { id: "a", lineTetri: 600 }, // +100
      { id: "b", lineTetri: 300 }, // unchanged
    ]);
    const result = computeSpending(planned, current, new Map());
    const deltaA = result.lineDeltas.find((d) => d.ingredientId === "a");
    const deltaB = result.lineDeltas.find((d) => d.ingredientId === "b");
    expect(deltaA?.deltaTetri).toBe(100);
    expect(deltaB?.deltaTetri).toBe(0);
  });

  it("empty session: paid=0, remaining=full current total", () => {
    const basket = makeBasket([
      { id: "a", lineTetri: 500 },
      { id: "b", lineTetri: 300 },
    ]);
    const result = computeSpending(basket, basket, new Map());
    expect(result.paidSoFarTetri).toBe(0);
    expect(result.remainingEstimateTetri).toBe(800);
  });
});
