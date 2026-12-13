// Run: npx vitest run scripts/ai   (small inline USDA rows, no network)
import { describe, expect, it } from "vitest";
import { findCandidates, parseCsvLine, pickNutrients, valuesFor, type UsdaFood } from "./usda.ts";
import { decide, nutritionRow } from "./match.ts";

const food = (fdcId: number, description: string, dataType = "sr_legacy_food"): UsdaFood => ({
  fdcId,
  description,
  dataType,
});

describe("usda", () => {
  it("parses quoted fields with commas and doubled quotes", () => {
    expect(parseCsvLine('"1","Rice, white, ""long"" grain",""')).toEqual(["1", 'Rice, white, "long" grain', ""]);
  });

  const nutrients = [
    { id: "1008", name: "Energy", unit_name: "KCAL" },
    { id: "1062", name: "Energy", unit_name: "kJ" },
    { id: "2048", name: "Energy (Atwater Specific Factors)", unit_name: "KCAL" },
    { id: "2047", name: "Energy (Atwater General Factors)", unit_name: "KCAL" },
    { id: "1003", name: "Protein", unit_name: "G" },
    { id: "1004", name: "Total lipid (fat)", unit_name: "G" },
    { id: "1005", name: "Carbohydrate, by difference", unit_name: "G" },
    { id: "1079", name: "Fiber, total dietary", unit_name: "G" },
    { id: "1093", name: "Sodium, Na", unit_name: "MG" },
  ];
  const ids = pickNutrients(nutrients);

  it("looks nutrient ids up by name and unit", () => {
    expect(ids.kcal).toEqual(["1008", "2048", "2047"]);
    expect(ids.sodium_mg).toEqual(["1093"]);
  });

  it("falls back through the energy ids and leaves missing values null", () => {
    const v = valuesFor(new Map([["2047", "120"], ["1003", "0"]]), ids);
    expect(v.kcal).toBe("120");
    expect(v.protein_g).toBe("0");
    expect(v.sodium_mg).toBeNull();
  });

  it("ranks the plain raw food first and lists Foundation before SR Legacy", () => {
    const foods = [
      food(1, "Chicken, broiler, breast, meat only, cooked, fried"),
      food(2, "Chicken, broiler, breast, meat only, raw"),
      food(3, "Soup, chicken noodle"),
      food(4, "Chicken, breast, raw", "foundation_food"),
    ];
    expect(findCandidates("chicken breast", "raw", foods).map((f) => f.fdcId)).toEqual([4, 2, 1, 3]);
  });

  it("matches singular and plural, and caps at 8", () => {
    const foods = Array.from({ length: 12 }, (_, i) => food(i + 1, `Tomatoes, red, variety ${i}`));
    expect(findCandidates("tomato", "whole", foods)).toHaveLength(8);
  });

  it("searches Georgian foods and plain milk by their USDA equivalents", () => {
    const foods = [food(1, "Cheese, mozzarella, whole milk"), food(2, "Milk, whole, 3.25% milkfat")];
    expect(findCandidates("sulguni", "fresh", foods)[0]?.fdcId).toBe(1);
    expect(findCandidates("milk", "liquid", foods)[0]?.fdcId).toBe(2);
  });

  it("returns nothing when no word matches", () => {
    expect(findCandidates("adjika", "paste", [food(1, "Milk, whole")])).toEqual([]);
  });
});

describe("match", () => {
  const m = { ingredientId: "ing_006", fdcId: 2, approximate: false, confidence: 0.9, note: "raw, plain" };
  const candidates = [food(2, "Chicken breast, raw")];

  it("accepts only confident picks from the candidate list", () => {
    expect(decide("ing_006", m, candidates)).toBeNull();
    expect(decide("ing_006", { ...m, confidence: 0.79 }, candidates)).toBe("low confidence 0.79");
    expect(decide("ing_006", { ...m, fdcId: 99 }, candidates)).toBe("fdcId 99 is not a candidate");
    expect(decide("ing_006", { ...m, fdcId: null }, candidates)).toBe("model found no match");
    expect(decide("ing_007", m, candidates)).toBe("answer is for ing_006");
  });

  it("writes a missing value as an empty cell, never 0", () => {
    const values = { kcal: "120", protein_g: "22.5", fat_g: "2.6", carbs_g: "0", fiber_g: null, sodium_mg: "45" };
    expect(nutritionRow("ing_006", 2, values, false, "raw")).toMatchObject({ fiber_g: "", carbs_g: "0", source: "usda" });
  });
});
