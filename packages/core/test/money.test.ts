import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  assertTetri,
  parseGelInput,
  formatGel,
  formatPlain,
  add,
  multiply,
  sum,
} from "../src/money.js";

describe("assertTetri", () => {
  it("accepts zero", () => expect(assertTetri(0)).toBe(0));
  it("accepts a positive integer", () => expect(assertTetri(24000)).toBe(24000));
  it("rejects a float", () => expect(() => assertTetri(1.5)).toThrow());
  it("rejects a negative", () => expect(() => assertTetri(-1)).toThrow());
  it("rejects non-safe integer", () =>
    expect(() => assertTetri(Number.MAX_SAFE_INTEGER + 1)).toThrow());
});

describe("parseGelInput – AT-05", () => {
  it("240 -> 24000", () => expect(parseGelInput("240")).toBe(24000));
  it("4.2 -> 420", () => expect(parseGelInput("4.2")).toBe(420));
  it("0.01 -> 1", () => expect(parseGelInput("0.01")).toBe(1));
  it("1.00 -> 100", () => expect(parseGelInput("1.00")).toBe(100));
  it("rejects more than 2 decimals", () =>
    expect(() => parseGelInput("1.001")).toThrow());
  it("rejects negative string", () =>
    expect(() => parseGelInput("-1")).toThrow());
  it("rejects empty string", () =>
    expect(() => parseGelInput("")).toThrow());
  it("rejects non-numeric", () =>
    expect(() => parseGelInput("abc")).toThrow());
});

describe("formatGel", () => {
  it("ka: 24000 -> '240,00 ₾'", () =>
    expect(formatGel(24000, "ka")).toBe("240,00 ₾"));
  it("en: 24000 -> '₾240.00'", () =>
    expect(formatGel(24000, "en")).toBe("₾240.00"));
  it("ka: 1000000 uses space as thousands separator", () =>
    expect(formatGel(1000000, "ka")).toBe("10 000,00 ₾"));
  it("en: 1000000 uses comma as thousands separator", () =>
    expect(formatGel(1000000, "en")).toBe("₾10,000.00"));
});

describe("formatPlain", () => {
  it("produces a parseable decimal string for round amounts", () =>
    expect(formatPlain(24000)).toBe("240.00"));
  it("produces a parseable decimal string for sub-100 amounts", () =>
    expect(formatPlain(420)).toBe("4.20"));
  it("produces a parseable decimal string for single tetri", () =>
    expect(formatPlain(1)).toBe("0.01"));
});

describe("arithmetic", () => {
  it("add(100, 50) = 150", () => expect(add(100, 50)).toBe(150));
  it("multiply(100, 3) = 300", () => expect(multiply(100, 3)).toBe(300));
  it("sum([100, 200, 300]) = 600", () => expect(sum([100, 200, 300])).toBe(600));
  it("sum([]) = 0", () => expect(sum([])).toBe(0));
});

describe("property tests", () => {
  it("add(a,b) - b === a for safe integers", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.integer({ min: 0, max: 1_000_000 }),
        (a, b) => add(a, b) - b === a
      )
    );
  });

  it("sum of list equals reduce", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 1_000_000 }), { maxLength: 100 }),
        (arr) => sum(arr) === arr.reduce((acc, x) => acc + x, 0)
      )
    );
  });

  it("parseGelInput(formatPlain(x)) === x for non-negative safe integers", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: Number.MAX_SAFE_INTEGER }),
        (x) => parseGelInput(formatPlain(x)) === x
      )
    );
  });
});
