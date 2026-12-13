import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRecipe } from '../packages/core/src/recipes/validate.js';
import { loadNutritionData } from './lib/nutrition-data';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const ALLERGENS = new Set([
  'gluten','dairy','egg','walnut','hazelnut','peanut',
  'sesame','soy','fish','shellfish','celery','mustard',
]);

const NUTRITION_GROUPS = new Set([
  'vegetable','fruit','legume','starchy_root','grain','meat','fish','egg',
  'dairy','nut_seed','fat','sugar','condiment','spice',
]);

function parseCSV(rel: string): Record<string, string>[] {
  const text = readFileSync(resolve(ROOT, rel), 'utf-8');
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0].split(',').map(h => h.trim());
  return lines.slice(1).map(line => {
    const vals = line.split(',');
    return Object.fromEntries(headers.map((h, i) => [h, (vals[i] ?? '').trim()]));
  });
}

let errors = 0;
function err(msg: string) { console.error('ERROR:', msg); errors++; }

const ingredients = parseCSV('data/ingredients.csv');
const ingredientIds = new Set<string>();
for (const row of ingredients) {
  if (!row.id) { err('ingredient row missing id'); continue; }
  if (ingredientIds.has(row.id)) err(`duplicate ingredient id: ${row.id}`);
  ingredientIds.add(row.id);
  if (row.allergens) {
    for (const a of row.allergens.split(';')) {
      if (!ALLERGENS.has(a)) err(`ingredient ${row.id}: unknown allergen "${a}"`);
    }
  }
  if (!NUTRITION_GROUPS.has(row.nutrition_group))
    err(`ingredient ${row.id}: invalid nutrition_group "${row.nutrition_group ?? ''}"`);
  for (const col of ['g_per_piece', 'g_per_ml']) {
    const v = row[col];
    if (v && !(Number(v) > 0)) err(`ingredient ${row.id}: ${col} must be a positive number, got "${v}"`);
  }
  if (row.base_unit === 'pcs' && !row.g_per_piece) err(`ingredient ${row.id}: pcs item needs g_per_piece`);
  if (row.base_unit === 'ml' && !row.g_per_ml) err(`ingredient ${row.id}: ml item needs g_per_ml`);
}
const ingredientById = new Map(ingredients.map(r => [r.id, r]));

const skus = parseCSV('data/skus.csv');
const skuIds = new Set<string>();
for (const row of skus) {
  if (!row.id) { err('sku row missing id'); continue; }
  if (skuIds.has(row.id)) err(`duplicate sku id: ${row.id}`);
  skuIds.add(row.id);
  if (!ingredientIds.has(row.ingredient_id))
    err(`sku ${row.id}: unknown ingredient_id "${row.ingredient_id}"`);
  if (!['pack', 'weight'].includes(row.sold_by))
    err(`sku ${row.id}: invalid sold_by "${row.sold_by}"`);
  if (!['known', 'unknown'].includes(row.allergen_status))
    err(`sku ${row.id}: invalid allergen_status "${row.allergen_status}"`);
  if (row.allergens) {
    for (const a of row.allergens.split(';')) {
      if (!ALLERGENS.has(a)) err(`sku ${row.id}: unknown allergen "${a}"`);
    }
  }
}

const aliases = parseCSV('data/aliases.csv');
for (const row of aliases) {
  if (!ingredientIds.has(row.ingredient_id))
    err(`alias: unknown ingredient_id "${row.ingredient_id}"`);
}

const template = parseCSV('data/prices/template.csv');
const templateSkuIds = new Set(template.map(r => r.sku_id));
for (const row of template) {
  if (!skuIds.has(row.sku_id)) err(`template: unknown sku_id "${row.sku_id}"`);
}
for (const id of skuIds) {
  if (!templateSkuIds.has(id)) err(`sku ${id} missing from prices/template.csv`);
}

// Build allergen map from ingredients for recipe validation
const ingredientAllergenMap = new Map<string, string[]>();
for (const row of ingredients) {
  if (!row.id) continue;
  const allergens = row.allergens ? row.allergens.split(';').filter(Boolean) : [];
  ingredientAllergenMap.set(row.id, allergens);
}

// Validate data/recipes/*.json
const nutritionData = loadNutritionData(ROOT);
const recipesDir = resolve(ROOT, 'data/recipes');
let recipeCount = 0;
if (existsSync(recipesDir)) {
  const files = readdirSync(recipesDir).filter(f => f.endsWith('.json'));
  for (const file of files) {
    const filePath = resolve(recipesDir, file);
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(filePath, 'utf-8'));
    } catch (e) {
      err(`recipes/${file}: invalid JSON — ${(e as Error).message}`);
      continue;
    }
    const result = validateRecipe(raw, {
      ingredientIds,
      ingredientAllergens: ingredientAllergenMap,
      ingredients: nutritionData.ingredients,
      nutrition: nutritionData.nutrition,
    });
    if (!result.valid) {
      for (const e of result.errors) {
        err(`recipes/${file}: ${e}`);
      }
    } else {
      for (const w of result.warnings) console.warn('WARNING:', `recipes/${file}: ${w}`);
    }
    // Nutrition needs a weight for every counted or poured line.
    const lines = (raw as { ingredients?: { ingredientId: string; unit: string }[] }).ingredients ?? [];
    for (const line of lines) {
      const ing = ingredientById.get(line.ingredientId);
      if (!ing) continue;
      if (line.unit === 'pcs' && !ing.g_per_piece)
        err(`recipes/${file}: ${ing.id} used in pcs but has no g_per_piece`);
      if ((line.unit === 'ml' || line.unit === 'L') && !ing.g_per_ml)
        err(`recipes/${file}: ${ing.id} used in ${line.unit} but has no g_per_ml`);
    }
    recipeCount++;
  }
}

if (errors > 0) {
  console.error(`\nvalidate:data FAILED — ${errors} error${errors !== 1 ? 's' : ''}`);
  process.exit(1);
} else {
  console.log(
    `validate:data OK — ${ingredients.length} ingredients, ${skus.length} skus,` +
    ` ${aliases.length} aliases, ${template.length} template rows, ${recipeCount} recipes`,
  );
}
