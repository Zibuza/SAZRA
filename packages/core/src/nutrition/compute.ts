import { convert } from "../units";
import type { RecipeIngredient } from "../recipes/schema";

/** Dried spices and herbs marked negligible count as 0 only up to this much per serving, combined. */
export const NEGLIGIBLE_MAX_G = 5;

const VEG_FRUIT_GROUPS = new Set(["vegetable", "fruit", "legume"]);
const SALT_PER_SODIUM = 2.5;

export interface NutritionIngredient {
  group: string;
  gPerPiece: number | null;
  gPerMl: number | null;
  edibleYield: number | null;
}

/** Values per 100 g edible portion. */
export interface NutritionRow {
  kcal: number | null;
  proteinG: number | null;
  fatG: number | null;
  carbsG: number | null;
  fiberG: number | null;
  sodiumMg: number | null;
  source: "usda" | "label" | "negligible";
}

/** Per serving. A nutrient missing from any line is null, never 0. */
export interface RecipeNutrition {
  kcal: number;
  proteinG: number | null;
  fatG: number | null;
  carbsG: number | null;
  fiberG: number | null;
  saltG: number | null;
  vegFruitG: number;
}

export interface NutritionRecipe {
  ingredients: RecipeIngredient[];
  baseServings: number;
}

type Ingredients = ReadonlyMap<string, NutritionIngredient>;
type Rows = ReadonlyMap<string, NutritionRow>;

interface Line {
  id: string;
  grams: number;
  ingredient: NutritionIngredient;
  row: NutritionRow;
}

function toGrams({ qty, unit }: RecipeIngredient, ing: NutritionIngredient): number | null {
  if (unit === "pcs") return ing.gPerPiece === null ? null : qty * ing.gPerPiece;
  if (unit === "ml" || unit === "L") {
    return ing.gPerMl === null ? null : convert(qty, unit, "g", { mlPerG: 1 / ing.gPerMl });
  }
  return convert(qty, unit, "g");
}

/** A line is usable when it has a weight, a row and, unless negligible, a yield and energy. */
function resolve(line: RecipeIngredient, ingredients: Ingredients, nutrition: Rows): Line | null {
  const ingredient = ingredients.get(line.ingredientId);
  const row = nutrition.get(line.ingredientId);
  if (!ingredient || !row) return null;
  const grams = toGrams(line, ingredient);
  if (grams === null) return null;
  if (row.source !== "negligible" && (row.kcal === null || ingredient.edibleYield === null)) return null;
  return { id: line.ingredientId, grams, ingredient, row };
}

function analyse(recipe: NutritionRecipe, ingredients: Ingredients, nutrition: Rows) {
  const counted: Line[] = [];
  const negligible: Line[] = [];
  const blockers = new Set<string>();
  for (const line of recipe.ingredients) {
    if (line.optional) continue;
    const resolved = resolve(line, ingredients, nutrition);
    if (!resolved) blockers.add(line.ingredientId);
    else (resolved.row.source === "negligible" ? negligible : counted).push(resolved);
  }
  const negligibleG = negligible.reduce((sum, l) => sum + l.grams, 0);
  if (negligibleG / recipe.baseServings > NEGLIGIBLE_MAX_G) {
    for (const l of negligible) blockers.add(l.id);
  }
  return { counted, blockers: [...blockers] };
}

/** Ingredient ids that make the recipe's nutrition null. */
export function nutritionBlockers(
  recipe: NutritionRecipe,
  ingredients: Ingredients,
  nutrition: Rows
): string[] {
  return analyse(recipe, ingredients, nutrition).blockers;
}

export function computeRecipeNutrition(
  recipe: NutritionRecipe,
  ingredients: Ingredients,
  nutrition: Rows
): RecipeNutrition | null {
  const { counted, blockers } = analyse(recipe, ingredients, nutrition);
  if (blockers.length > 0) return null;

  const perServing = (key: Exclude<keyof NutritionRow, "source">): number | null => {
    let total = 0;
    for (const { grams, ingredient, row } of counted) {
      const value = row[key];
      if (value === null || ingredient.edibleYield === null) return null;
      total += (grams * ingredient.edibleYield * value) / 100;
    }
    return total / recipe.baseServings;
  };

  const kcal = perServing("kcal");
  if (kcal === null) return null;
  const sodiumMg = perServing("sodiumMg");
  const vegFruit = counted
    .filter((l) => VEG_FRUIT_GROUPS.has(l.ingredient.group))
    .reduce((sum, l) => sum + l.grams * (l.ingredient.edibleYield ?? 0), 0);

  return {
    kcal,
    proteinG: perServing("proteinG"),
    fatG: perServing("fatG"),
    carbsG: perServing("carbsG"),
    fiberG: perServing("fiberG"),
    saltG: sodiumMg === null ? null : (sodiumMg * SALT_PER_SODIUM) / 1000,
    vegFruitG: vegFruit / recipe.baseServings,
  };
}
