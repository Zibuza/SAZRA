// Prints per-serving energy, protein and salt for every recipe and the slot-band result.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeRecipeNutrition, nutritionBlockers } from '../packages/core/src/nutrition/compute';
import { isBandSlot, slotFit } from '../packages/core/src/nutrition/bands';
import { RecipeSchema } from '../packages/core/src/recipes/schema';
import { loadNutritionData } from './lib/nutrition-data';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { names, ingredients, nutrition } = loadNutritionData(ROOT);
const dir = resolve(ROOT, 'data/recipes');

const rows: string[][] = [];
const count = { total: 0, pass: 0, outOfBand: 0, noData: 0 };
const blockedBy = new Map<string, number>();
const fmt = (v: number | null, digits: number) => (v === null ? '?' : v.toFixed(digits));

for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const recipe = RecipeSchema.parse(JSON.parse(readFileSync(resolve(dir, file), 'utf-8')));
  const name = file.replace(/\.json$/, '');
  count.total++;

  const n = computeRecipeNutrition(recipe, ingredients, nutrition);
  if (!n) {
    count.noData++;
    const ids = nutritionBlockers(recipe, ingredients, nutrition);
    for (const id of ids) blockedBy.set(id, (blockedBy.get(id) ?? 0) + 1);
    const missing = ids.map((id) => names.get(id) ?? id).join(', ');
    rows.push([name, '-', '-', '-', `NO DATA: ${missing}`]);
    continue;
  }

  const fits = recipe.mealSlots.filter(isBandSlot).map((slot) => ({ slot, ...slotFit(n, slot) }));
  if (fits.some((f) => f.inBand)) count.pass++;
  else count.outOfBand++;
  const result = fits.map((f) => {
    const warns = [f.proteinWarn ? 'protein' : '', f.saltWarn ? 'salt' : ''].filter(Boolean);
    const status = f.kcalStatus === 'ok' ? 'ok' : f.kcalStatus.toUpperCase();
    return `${f.slot} ${status}${warns.length ? ` (${warns.join(', ')})` : ''}`;
  });
  rows.push([name, fmt(n.kcal, 0), fmt(n.proteinG, 1), fmt(n.saltG, 1), result.join('; ')]);
}

const table = [['recipe', 'kcal', 'protein g', 'salt g', 'slot bands'], ...rows];
const widths = table[0]!.map((_, i) => Math.max(...table.map((r) => r[i]!.length)));
for (const r of table) console.log(r.map((cell, i) => cell.padEnd(widths[i]!)).join(' | ').trimEnd());

console.log(
  `\n${count.total} recipes: ${count.pass} publishable, ${count.outOfBand} outside every declared band,` +
  ` ${count.noData} without nutrition`,
);
if (blockedBy.size > 0) {
  console.log('\nIngredients blocking nutrition (recipes affected):');
  for (const [id, n] of [...blockedBy].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${id} ${names.get(id) ?? '?'}: ${n}`);
  }
}
