import { describe, it, expect } from "vitest";
import { normalize, georgianToLatin, searchIngredients } from "./text";
import type { IngredientAlias } from "./types";

// 10 aliases as fixtures (data/aliases.csv rows + retailer rows for AT-55 / retailer test)
const ALIASES: IngredientAlias[] = [
  { ingredient_id: "ing_001", locale: "ka", alias: "ლობიო",          normalized: normalize("ლობიო") },
  { ingredient_id: "ing_001", locale: "en", alias: "lobio",           normalized: normalize("lobio") },
  { ingredient_id: "ing_001", locale: "ru", alias: "лобио",           normalized: normalize("лобио") },
  { ingredient_id: "ing_047", locale: "ka", alias: "კინძი",           normalized: normalize("კინძი") },
  { ingredient_id: "ing_047", locale: "en", alias: "coriander leaves", normalized: normalize("coriander leaves") },
  { ingredient_id: "ing_048", locale: "ka", alias: "კინძის თესლი",    normalized: normalize("კინძის თესლი") },
  { ingredient_id: "ing_048", locale: "en", alias: "coriander seed",   normalized: normalize("coriander seed") },
  { ingredient_id: "ret_001", locale: "ka", alias: "ორი ნაბიჯი",     normalized: normalize("ორი ნაბიჯი") },
  { ingredient_id: "ret_001", locale: "en", alias: "Ori Nabiji",       normalized: normalize("Ori Nabiji") },
  { ingredient_id: "ret_001", locale: "en", alias: "2 Nabiji",         normalized: normalize("2 Nabiji") },
];

describe("normalize", () => {
  it("lowercases, trims and collapses spaces", () => {
    expect(normalize("  Lobio  ")).toBe("lobio");
    expect(normalize("Red  Kidney  Bean")).toBe("red kidney bean");
  });

  it("strips punctuation but keeps letters and digits", () => {
    expect(normalize("2 Nabiji!")).toBe("2 nabiji");
    expect(normalize("კინძი.")).toBe("კინძი");
  });

  it("applies NFC and preserves Georgian script", () => {
    const ka = "ლობიო";
    expect(normalize(ka)).toBe(ka.normalize("NFC").toLowerCase());
  });
});

describe("georgianToLatin", () => {
  it("converts ლობიო to lobio", () => {
    expect(normalize(georgianToLatin("ლობიო"))).toBe("lobio");
  });

  it("converts ორი ნაბიჯი to ori nabiji", () => {
    expect(normalize(georgianToLatin("ორი ნაბიჯი"))).toBe("ori nabiji");
  });

  it("passes non-Georgian characters through unchanged", () => {
    expect(georgianToLatin("lobio")).toBe("lobio");
  });
});

describe("searchIngredients — AT-55", () => {
  it("Georgian query ლობიო returns ing_001", () => {
    expect(searchIngredients("ლობიო", ALIASES)).toContain("ing_001");
  });

  it("Latin query lobio returns ing_001", () => {
    expect(searchIngredients("lobio", ALIASES)).toContain("ing_001");
  });

  it("padded Latin query 'Lobio ' returns ing_001", () => {
    expect(searchIngredients("Lobio ", ALIASES)).toContain("ing_001");
  });

  it("Cyrillic query лобио returns ing_001", () => {
    expect(searchIngredients("лобио", ALIASES)).toContain("ing_001");
  });

  it("all four queries return the same single ingredient", () => {
    const ids = ["ლობიო", "lobio", "Lobio ", "лобио"].map((q) =>
      searchIngredients(q, ALIASES)
    );
    expect(ids[0]).toEqual(ids[1]);
    expect(ids[1]).toEqual(ids[2]);
    expect(ids[2]).toEqual(ids[3]);
    expect(ids[0]).toEqual(["ing_001"]);
  });
});

describe("searchIngredients — retailer aliases", () => {
  it("Georgian query ორი ნაბიჯი returns ret_001", () => {
    expect(searchIngredients("ორი ნაბიჯი", ALIASES)).toContain("ret_001");
  });

  it("Latin query Ori Nabiji returns ret_001", () => {
    expect(searchIngredients("Ori Nabiji", ALIASES)).toContain("ret_001");
  });

  it("numeral alias 2 Nabiji returns ret_001", () => {
    expect(searchIngredients("2 Nabiji", ALIASES)).toContain("ret_001");
  });
});

describe("searchIngredients — coriander disambiguation", () => {
  it("coriander leaves and coriander seed are two different results", () => {
    const results = searchIngredients("coriander", ALIASES);
    expect(results).toContain("ing_047");
    expect(results).toContain("ing_048");
    expect(results.length).toBe(2);
  });

  it("coriander leaves returns only ing_047", () => {
    const results = searchIngredients("coriander leaves", ALIASES);
    expect(results).toEqual(["ing_047"]);
  });

  it("coriander seed returns only ing_048", () => {
    const results = searchIngredients("coriander seed", ALIASES);
    expect(results).toEqual(["ing_048"]);
  });
});

describe("searchIngredients — ranking", () => {
  it("exact matches rank above prefix matches", () => {
    // 'lobio' exact matches ing_001/en; 'lobio' is also prefix of nothing else here
    const results = searchIngredients("lobio", ALIASES);
    expect(results[0]).toBe("ing_001");
  });

  it("empty query returns empty array", () => {
    expect(searchIngredients("", ALIASES)).toEqual([]);
    expect(searchIngredients("   ", ALIASES)).toEqual([]);
  });
});
