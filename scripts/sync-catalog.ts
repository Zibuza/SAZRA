/**
 * sync-catalog.ts
 * Upserts ingredients, aliases, SKUs, PUBLISHED recipes and current prices from data/
 * into Supabase (PostgREST, service role key from .env). Safe to re-run.
 * Usage: npm run sync:catalog
 */

import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { parseGelInput } from "../packages/core/src/money";
import { normalize } from "../packages/core/src/text";
import { RecipeSchema } from "../packages/core/src/recipes/schema";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
config({ path: resolve(ROOT, ".env"), quiet: true });

const URL_BASE = process.env["SUPABASE_URL"];
const KEY = process.env["SUPABASE_SERVICE_ROLE_KEY"];
const BRANCH_ID = "branch_nikora_vazha_pshavela";

type Row = Record<string, unknown>;

function parseCSV(rel: string): Record<string, string>[] {
  const text = readFileSync(resolve(ROOT, rel), "utf-8").replace(/^﻿/, "");
  if (text.includes('"')) throw new Error(`${rel}: quoted CSV fields are not supported`);
  const lines = text.trim().split(/\r?\n/);
  const headers = (lines[0] ?? "").split(",").map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const vals = line.split(",");
    return Object.fromEntries(headers.map((h, i) => [h, (vals[i] ?? "").trim()]));
  });
}

const list = (s: string | undefined) => (s ? s.split(";").filter(Boolean) : []);

/** Newest data/prices/YYYY-MM-DD.csv */
function latestPriceFile(): string {
  const dated = readdirSync(resolve(ROOT, "data/prices"))
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.csv$/.test(f))
    .sort();
  const last = dated.at(-1);
  if (!last) throw new Error("data/prices: no dated price file");
  return `data/prices/${last}`;
}

async function api(method: string, path: string, body?: unknown, prefer?: string): Promise<Response> {
  const res = await fetch(`${URL_BASE}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: KEY!,
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path.split("?")[0]}: ${res.status} ${await res.text()}`);
  return res;
}

async function upsert(table: string, rows: Row[], conflict = "id", resolution = "merge-duplicates") {
  if (rows.length === 0) return;
  await api("POST", `${table}?on_conflict=${conflict}`, rows, `resolution=${resolution},return=minimal`);
}

async function count(table: string, filter = ""): Promise<number> {
  const res = await api("HEAD", `${table}?select=*${filter}`, undefined, "count=exact");
  return Number(res.headers.get("content-range")?.split("/")[1]);
}

async function main() {
  if (!URL_BASE || !KEY) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env");

  const ingredients = parseCSV("data/ingredients.csv").map((r) => ({
    id: r["id"],
    title_ka: r["title_ka"],
    title_en: r["title_en"],
    category: r["category"],
    base_unit: r["base_unit"],
    form: r["form"] || null,
    edible_yield: r["edible_yield"] ? Number(r["edible_yield"]) : null,
    allergens: list(r["allergens"]),
  }));

  const aliasMap = new Map<string, Row>();
  for (const r of parseCSV("data/aliases.csv")) {
    const normalized = normalize(r["alias"] ?? "");
    aliasMap.set(`${r["ingredient_id"]}|${r["locale"]}|${normalized}`, {
      ingredient_id: r["ingredient_id"],
      locale: r["locale"],
      alias: r["alias"],
      normalized,
    });
  }
  const aliases = [...aliasMap.values()];

  const skus = parseCSV("data/skus.csv").map((r) => ({
    id: r["id"],
    ingredient_id: r["ingredient_id"],
    brand: r["brand"] || null,
    name: r["name_en"],
    net_amount: Number(r["net_amount"]),
    unit: r["unit"],
    sold_by: r["sold_by"],
    sale_increment: Number(r["sale_increment"]),
    allergens: list(r["allergens"]),
    allergen_status: r["allergen_status"],
    active: true,
  }));

  const recipeDir = resolve(ROOT, "data/recipes");
  const recipes = readdirSync(recipeDir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(resolve(recipeDir, f), "utf-8").replace(/^﻿/, "")) as Row)
    .filter((raw) => raw["status"] === "PUBLISHED")
    .map((raw) => {
      const r = RecipeSchema.parse(raw);
      const { id, slug, revision, status, title_ka, title_en } = r;
      return { id, slug, revision, status, title_ka, title_en, data: raw };
    });

  const priceFile = latestPriceFile();
  const offers = parseCSV(priceFile).map((r) => ({
    id: `offer_${r["sku_id"]}_${r["observed_at"]}`,
    sku_id: r["sku_id"]!,
    branch_id: BRANCH_ID,
    channel: "IN_STORE",
    price_tetri: parseGelInput(r["price_gel"] ?? ""),
    source: "manual_observation",
    observed_at: r["observed_at"]!,
    valid_until: null,
    state: "ACTIVE",
  }));

  await upsert("city", [{ id: "city_tbilisi", country_code: "GE", name_ka: "თბილისი", name_en: "Tbilisi" }]);
  await upsert("retailer", [
    { id: "retailer_nikora", brand_name_ka: "ნიკორა", brand_name_en: "Nikora", aliases: ["nikora", "ნიკორა"] },
  ]);
  await upsert("store_branch", [
    {
      id: BRANCH_ID,
      retailer_id: "retailer_nikora",
      city_id: "city_tbilisi",
      label: "Nikora — Vazha-Pshavela Ave, Tbilisi",
      modes: ["IN_STORE"],
    },
  ]);
  await upsert("ingredient", ingredients);
  await upsert("ingredient_alias", aliases, "ingredient_id,locale,normalized");
  await upsert("sku", skus);
  await upsert("recipe", recipes);
  // price history is never overwritten: existing offers are left as they are
  await upsert("offer", offers, "id", "ignore-duplicates");
  for (const o of offers) {
    await api(
      "PATCH",
      `offer?sku_id=eq.${o.sku_id}&branch_id=eq.${BRANCH_ID}&state=eq.ACTIVE` +
        `&observed_at=lt.${encodeURIComponent(o.observed_at)}`,
      { state: "SUPERSEDED" },
      "return=minimal",
    );
  }

  const report = [
    { table: "ingredient", data: ingredients.length, supabase: await count("ingredient") },
    { table: "ingredient_alias", data: aliases.length, supabase: await count("ingredient_alias") },
    { table: "sku", data: skus.length, supabase: await count("sku") },
    { table: "recipe (published)", data: recipes.length, supabase: await count("recipe", "&status=eq.PUBLISHED") },
    { table: "offer (active)", data: offers.length, supabase: await count("offer", "&state=eq.ACTIVE") },
  ];
  console.log(`Prices from ${priceFile}`);
  console.table(report);
  const off = report.filter((r) => r.data !== r.supabase);
  if (off.length > 0) throw new Error(`row count mismatch: ${off.map((r) => r.table).join(", ")}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
