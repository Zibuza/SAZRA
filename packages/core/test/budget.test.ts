import { describe, it, expect } from "vitest";
import { evaluateBudget, fitsBudget } from "../src/planner/budget";
import type { BasketResult } from "../src/pricing/basket";

function makeBasket(overrides: Partial<BasketResult> = {}): BasketResult {
  return {
    lines: [],
    knownSubtotalTetri: 5000,
    completeTotalTetri: 5000,
    foodSubtotalTetri: 5000,
    coverage: { pricedLines: 3, requiredLines: 3 },
    ...overrides,
  };
}

describe("evaluateBudget", () => {
  it("returns ESTIMATED_UNDER_BUDGET when total fits", () => {
    const basket = makeBasket({ completeTotalTetri: 5000 });
    const result = evaluateBudget(basket, 10000, 1000);
    expect(result.status).toBe("ESTIMATED_UNDER_BUDGET");
    expect(result.headroomTetri).toBe(4000);
    expect(result.totalTetri).toBe(5000);
  });

  it("returns ESTIMATED_OVER_BUDGET when total exceeds budget", () => {
    const basket = makeBasket({ completeTotalTetri: 9500 });
    const result = evaluateBudget(basket, 10000, 1000);
    expect(result.status).toBe("ESTIMATED_OVER_BUDGET");
    expect(result.headroomTetri).toBe(-500);
  });

  it("returns AFFORDABILITY_UNDETERMINED when completeTotalTetri is null", () => {
    const basket = makeBasket({
      completeTotalTetri: null,
      knownSubtotalTetri: 3000,
    });
    const result = evaluateBudget(basket, 10000, 1000);
    expect(result.status).toBe("AFFORDABILITY_UNDETERMINED");
    expect(result.headroomTetri).toBeNull();
    expect(result.lowerBoundTetri).toBe(3000);
    expect(result.totalTetri).toBeNull();
  });

  it("headroom accounts for contingency", () => {
    const basket = makeBasket({ completeTotalTetri: 5000 });
    const result = evaluateBudget(basket, 10000, 3000);
    expect(result.headroomTetri).toBe(2000);
  });
});

describe("fitsBudget (strict ceiling)", () => {
  it("exactly at ceiling fits", () => {
    expect(fitsBudget(9000, 10000, 1000)).toBe(true);
  });
  it("over by 1 tetri does not fit", () => {
    expect(fitsBudget(9001, 10000, 1000)).toBe(false);
  });
  it("unknown total never fits", () => {
    expect(fitsBudget(null, 10000, 0)).toBe(false);
  });
});
