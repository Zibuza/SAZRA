// Reads the USDA FoodData Central CSV downloads and finds candidate foods. All nutrient values are
// taken from these files as the original strings; nothing here or in the model invents a number.
import { createReadStream, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";

export type UsdaFood = { fdcId: number; description: string; dataType: string };
export const FIELDS = ["kcal", "protein_g", "fat_g", "carbs_g", "fiber_g", "sodium_mg"] as const;
export type Field = (typeof FIELDS)[number];
export type Values = Record<Field, string | null>;
type NutrientIds = Record<Field, string[]>;

export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c !== '"') cur += c;
      else if (line[i + 1] === '"') cur += line[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out;
}

export function toObjects(text: string): Record<string, string>[] {
  const [head, ...rows] = text.replace(/^﻿/, "").split(/\r?\n/).filter(Boolean);
  const headers = parseCsvLine(head ?? "");
  return rows.map((r) => {
    const vals = parseCsvLine(r);
    return Object.fromEntries(headers.map((h, i) => [h, vals[i] ?? ""]));
  });
}

/** Ids by name and unit. Energy lists its fallbacks in order of preference. */
export function pickNutrients(rows: Record<string, string>[]): NutrientIds {
  const ids = (unit: string, ...names: string[]) =>
    names.flatMap((n) => rows.filter((r) => r.name === n && r.unit_name?.toUpperCase() === unit).map((r) => r.id!));
  return {
    kcal: ids("KCAL", "Energy", "Energy (Atwater Specific Factors)", "Energy (Atwater General Factors)"),
    protein_g: ids("G", "Protein"),
    fat_g: ids("G", "Total lipid (fat)"),
    carbs_g: ids("G", "Carbohydrate, by difference"),
    fiber_g: ids("G", "Fiber, total dietary"),
    sodium_mg: ids("MG", "Sodium, Na"),
  };
}

export function valuesFor(amounts: Map<string, string>, ids: NutrientIds): Values {
  const first = (list: string[]) => list.map((id) => amounts.get(id)).find((v) => v !== undefined && v !== "");
  return Object.fromEntries(FIELDS.map((f) => [f, first(ids[f]) ?? null])) as Values;
}

const stem = (w: string) => w.replace(/ies$/, "y").replace(/(oes|ses|ches)$/, (s) => s.slice(0, -2)).replace(/s$/, "");
const words = (s: string) => s.toLowerCase().split(/[^a-z]+/).filter(Boolean).map(stem);

// Words that describe the ingredient's state; a description carrying them is preferred.
const FORM_WORDS: Record<string, string[]> = {
  raw: ["raw"], whole: ["raw", "whole"], fresh: ["fresh", "raw"], dry: ["dry", "raw"], canned: ["canned"],
  frozen: ["frozen"], cooked: ["cooked"], paste: ["paste"], powder: ["powder"], salted: ["salted"],
};
const PROCESSED = ["cooked", "fried", "roasted", "boiled", "baked", "canned", "dried", "frozen", "smoked", "breaded"];

function score(want: string[], form: string, description: string): number {
  const have = words(description);
  const hits = want.filter((w) => have.includes(w)).length;
  if (!hits) return 0;
  const formWords = (FORM_WORDS[form] ?? [form]).map(stem);
  let s = (hits / want.length) * 100;
  if (hits === want.length) s += 50;
  if (have[0] === want[0] || have[0] === want[want.length - 1]) s += 20;
  s += formWords.filter((w) => have.includes(w)).length * 10;
  s -= PROCESSED.map(stem).filter((w) => have.includes(w) && !formWords.includes(w) && !want.includes(w)).length * 10;
  return s - have.length * 0.5; // shorter descriptions are plainer
}

// What to search for when USDA uses another name. The Georgian equivalents are the ones P7 names.
const SEARCH_AS: Record<string, string> = {
  milk: "milk whole",
  sulguni: "mozzarella cheese whole milk",
  "imeretian cheese": "cheese white fresh",
  matsoni: "yogurt plain whole milk",
  nadughi: "ricotta cheese whole milk",
};

/** Up to `limit` foods by text match. Foundation Foods are listed before SR Legacy. */
export function findCandidates(title: string, form: string, foods: UsdaFood[], limit = 8): UsdaFood[] {
  const want = words(SEARCH_AS[title.toLowerCase()] ?? title);
  const rank = (type: string) =>
    foods
      .filter((f) => f.dataType === type)
      .map((f) => ({ f, s: score(want, form, f.description) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || a.f.fdcId - b.f.fdcId)
      .map((x) => x.f);
  // Foundation gets at most half the slots, so SR Legacy's plain entries are not crowded out.
  const foundation = rank("foundation_food").slice(0, limit / 2);
  return [...foundation, ...rank("sr_legacy_food")].slice(0, limit);
}

const SETS = [
  { dir: "foundation", type: "foundation_food" },
  { dir: "sr_legacy", type: "sr_legacy_food" },
];
const complete = (dir: string) => ["food.csv", "food_nutrient.csv", "nutrient.csv"].every((f) => existsSync(join(dir, f)));

/** Foods of every complete download under `root`; `missing` names the folders that were skipped. */
export function loadFoods(root: string) {
  const present = SETS.filter((s) => complete(join(root, s.dir)));
  const missing = SETS.filter((s) => !present.includes(s)).map((s) => s.dir);
  if (!present.length) throw new Error(`no complete USDA download under ${root}`);
  const read = (dir: string, file: string) => toObjects(readFileSync(join(root, dir, file), "utf-8"));
  const foods = present.flatMap((s) =>
    read(s.dir, "food.csv")
      .filter((r) => r.data_type === s.type)
      .map((r) => ({ fdcId: Number(r.fdc_id), description: r.description!, dataType: s.type })),
  );
  const nutrientIds = pickNutrients(present.flatMap((s) => read(s.dir, "nutrient.csv")));
  return { foods, nutrientIds, missing, dirs: present.map((s) => join(root, s.dir)) };
}

/** Streams food_nutrient.csv and keeps only the wanted foods: fdcId → nutrient id → amount. */
export async function loadAmounts(dirs: string[], fdcIds: Set<number>) {
  const out = new Map<number, Map<string, string>>();
  for (const dir of dirs) {
    let cols: { food: number; nutrient: number; amount: number } | null = null;
    const lines = createInterface({ input: createReadStream(join(dir, "food_nutrient.csv")), crlfDelay: Infinity });
    for await (const line of lines) {
      const v = parseCsvLine(line);
      if (!cols) {
        cols = { food: v.indexOf("fdc_id"), nutrient: v.indexOf("nutrient_id"), amount: v.indexOf("amount") };
        continue;
      }
      const id = Number(v[cols.food]);
      if (!fdcIds.has(id)) continue;
      if (!out.has(id)) out.set(id, new Map());
      out.get(id)!.set(v[cols.nutrient]!, v[cols.amount]!);
    }
  }
  return out;
}
