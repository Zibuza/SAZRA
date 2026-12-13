// Reads data/ingredients.csv and data/nutrition.csv into the maps core expects. An empty cell is
// null, never 0.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { toObjects } from '../ai/lib/usda';
import type { NutritionIngredient, NutritionRow } from '../../packages/core/src/nutrition/compute';

function num(value: string | undefined, where: string): number | null {
  if (value === undefined || value.trim() === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${where}: not a valid number "${value}"`);
  return n;
}

function source(value: string | undefined, where: string): NutritionRow['source'] {
  if (value === 'usda' || value === 'label' || value === 'negligible') return value;
  throw new Error(`${where}: unknown source "${value ?? ''}"`);
}

export function loadNutritionData(root: string) {
  const read = (rel: string) => toObjects(readFileSync(resolve(root, rel), 'utf-8'));
  const names = new Map<string, string>();
  const ingredients = new Map<string, NutritionIngredient>();
  for (const r of read('data/ingredients.csv')) {
    const at = `ingredients.csv ${r.id}`;
    names.set(r.id!, r.title_en!);
    ingredients.set(r.id!, {
      group: r.nutrition_group!,
      gPerPiece: num(r.g_per_piece, at),
      gPerMl: num(r.g_per_ml, at),
      edibleYield: num(r.edible_yield, at),
    });
  }
  const nutrition = new Map<string, NutritionRow>();
  for (const r of read('data/nutrition.csv')) {
    const at = `nutrition.csv ${r.ingredient_id}`;
    nutrition.set(r.ingredient_id!, {
      kcal: num(r.kcal, at),
      proteinG: num(r.protein_g, at),
      fatG: num(r.fat_g, at),
      carbsG: num(r.carbs_g, at),
      fiberG: num(r.fiber_g, at),
      sodiumMg: num(r.sodium_mg, at),
      source: source(r.source, at),
    });
  }
  return { names, ingredients, nutrition };
}
