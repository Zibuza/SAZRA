import { describe, it, expect } from "vitest";
import { convert, INVALID_UNIT_CONVERSION } from "../src/units.js";

describe("convert – base unit normalization", () => {
  it("g stays g", () => expect(convert(500, "g", "g")).toBe(500));
  it("kg -> g: 1.5 kg = 1500 g", () => expect(convert(1.5, "kg", "g")).toBe(1500));
  it("ml stays ml", () => expect(convert(250, "ml", "ml")).toBe(250));
  it("L -> ml: 2 L = 2000 ml", () => expect(convert(2, "L", "ml")).toBe(2000));
  it("pcs stays pcs", () => expect(convert(3, "pcs", "pcs")).toBe(3));
});

describe("convert – ml <-> g requires a factor", () => {
  it("250 ml milk -> g with factor 1.03 = 257.5 g", () =>
    expect(convert(250, "ml", "g", { mlPerG: 1 / 1.03 })).toBeCloseTo(250 * 1.03, 5));

  it("throws INVALID_UNIT_CONVERSION when no ml<->g factor given", () =>
    expect(() => convert(250, "ml", "g")).toThrow(INVALID_UNIT_CONVERSION));

  it("throws INVALID_UNIT_CONVERSION for incompatible units (g -> ml, no factor)", () =>
    expect(() => convert(100, "g", "ml")).toThrow(INVALID_UNIT_CONVERSION));

  it("throws INVALID_UNIT_CONVERSION for pcs -> g", () =>
    expect(() => convert(1, "pcs", "g")).toThrow(INVALID_UNIT_CONVERSION));
});
