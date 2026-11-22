/**
 * import-catalog.ts
 * Upserts ingredients, aliases, SKUs, and PUBLISHED recipes into Supabase.
 * Usage: npx tsx scripts/import-catalog.ts [--apply]
 * Without --apply: dry-run (prints counts, no DB writes).
 * Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env (only when --apply).
 */

import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const apply = process.argv.includes("--apply");

// ---- CSV parser ----

function parseCSV(rel: string): Record<string, string>[] {
  const text = readFileSync(resolve(ROOT, rel), "utf-8");
  const lines = text.trim().split(/\r?\n/);
  const headers = (lines[0] ?? "").split(",").map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const vals = line.split(",");
    return Object.fromEntries(headers.map((h, i) => [h, (vals[i] ?? "").trim()]));
  });
}

// ---- Load data ----

const ingredients = parseCSV("data/ingredients.csv");
const skus = parseCSV("data/skus.csv");
const aliases = parseCSV("data/aliases.csv");

const recipesDir = resolve(ROOT, "data/recipes");
const recipeFiles = readdirSync(recipesDir).filter((f) => f.endsWith(".json"));
const publishedRecipes: unknown[] = [];
for (const file of recipeFiles) {
  const raw = JSON.parse(readFileSync(resolve(recipesDir, file), "utf-8")) as Record<string, unknown>;
  if (raw["status"] === "PUBLISHED") publishedRecipes.push(raw);
}

// ---- Dry-run summary ----

console.log(apply ? "Applying catalog import..." : "Dry run (no changes written):");
console.log(`  Ingredients : ${ingredients.length}`);
console.log(`  SKUs        : ${skus.length}`);
console.log(`  Aliases     : ${aliases.length}`);
console.log(`  Recipes (PUBLISHED): ${publishedRecipes.length}`);

if (!apply) {
  console.log("\nRun with --apply to write to Supabase.");
  process.exit(0);
}

// ---- Apply: upsert to Supabase ----

async function runApply() {
  const supabaseUrl = process.env["SUPABASE_URL"];
  const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!supabaseUrl || !serviceKey) {
    console.error("ERROR: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env");
    process.exit(1);
  }

  // Dynamic import so the module is never loaded under apps/
  const { createClient } = await import("@supabase/supabase-js");
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  async function upsert(table: string, rows: Record<string, unknown>[]) {
    if (rows.length === 0) return;
    const { error } = await db.from(table).upsert(rows as Parameters<typeof db.from>[0]);
    if (error) throw new Error(`${table}: ${error.message}`);
  }

  const ingRows = ingredients.map((r) => ({
    id: r["id"],
    title_ka: r["title_ka"],
    title_en: r["title_en"],
    category: r["category"],
    base_unit: r["base_unit"],
    form: r["form"] || null,
    edible_yield: r["edible_yield"] ? parseFloat(r["edible_yield"]) : null,
    allergens: r["allergens"] ? r["allergens"].split(";").filter(Boolean) : [],
  }));
  await upsert("ingredients", ingRows);
  console.log(`  ✓ ingredients upserted: ${ingRows.length}`);

  const skuRows = skus.map((r) => ({
    id: r["id"],
    ingredient_id: r["ingredient_id"],
    brand: r["brand"] || null,
    name: r["name_en"],
    net_amount: parseFloat(r["net_amount"] ?? "0"),
    unit: r["unit"],
    sold_by: r["sold_by"],
    sale_increment: parseFloat(r["sale_increment"] ?? "1"),
    allergens: r["allergens"] ? r["allergens"].split(";").filter(Boolean) : [],
    allergen_status: r["allergen_status"],
    active: true,
  }));
  await upsert("skus", skuRows);
  console.log(`  ✓ skus upserted: ${skuRows.length}`);

  const aliasRows = aliases.map((r) => ({
    ingredient_id: r["ingredient_id"],
    locale: r["locale"],
    alias: r["alias"],
    normalized: r["alias"]?.toLowerCase().trim(),
  }));
  await upsert("ingredient_aliases", aliasRows);
  console.log(`  ✓ aliases upserted: ${aliasRows.length}`);

  await upsert("recipes", publishedRecipes as Record<string, unknown>[]);
  console.log(`  ✓ recipes upserted: ${publishedRecipes.length}`);

  console.log("\nCatalog import complete.");
}

runApply().catch((e) => { console.error(e); process.exit(1); });
