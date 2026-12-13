import { RecipeSchema } from "./schema";
import type { Recipe } from "./schema";
import { computeRecipeNutrition, nutritionBlockers } from "../nutrition/compute";
import type { NutritionIngredient, NutritionRow } from "../nutrition/compute";
import { isBandSlot, slotFit } from "../nutrition/bands";

export type ValidationResult =
  | { valid: true; recipe: Recipe; warnings: string[] }
  | { valid: false; errors: string[] };

export interface ValidateOptions {
  /** ingredientId → allergen[] map from catalog */
  ingredientAllergens: Map<string, string[]>;
  /** set of all known ingredient ids */
  ingredientIds: Set<string>;
  /** ingredientId → weights, yield and nutrition group */
  ingredients: ReadonlyMap<string, NutritionIngredient>;
  /** ingredientId → values per 100 g from data/nutrition.csv */
  nutrition: ReadonlyMap<string, NutritionRow>;
}

export function validateRecipe(raw: unknown, opts: ValidateOptions): ValidationResult {
  const parsed = RecipeSchema.safeParse(raw);
  if (!parsed.success) {
    return { valid: false, errors: parsed.error.issues.map(i => i.message) };
  }

  const recipe = parsed.data;
  const errors: string[] = [];
  const warnings: string[] = [];

  // Every ingredientId must exist
  for (const ing of recipe.ingredients) {
    if (!opts.ingredientIds.has(ing.ingredientId)) {
      errors.push(`unknown ingredientId: ${ing.ingredientId}`);
    }
  }

  // declaredAllergens must equal the union of all ingredient allergens (all components)
  const catalogAllergenUnion = new Set<string>();
  for (const ing of recipe.ingredients) {
    const allergens = opts.ingredientAllergens.get(ing.ingredientId) ?? [];
    for (const a of allergens) {
      catalogAllergenUnion.add(a);
    }
  }
  const declared = new Set(recipe.declaredAllergens);

  for (const a of catalogAllergenUnion) {
    if (!declared.has(a)) {
      errors.push(`declaredAllergens missing "${a}" (present in an ingredient)`);
    }
  }
  for (const a of declared) {
    if (!catalogAllergenUnion.has(a)) {
      errors.push(`declaredAllergens lists "${a}" but no ingredient contains it`);
    }
  }

  // PUBLISHED requirements
  if (recipe.status === "PUBLISHED") {
    if (!recipe.reviewedBy) errors.push('PUBLISHED recipe requires reviewedBy');
    if (!recipe.reviewedAt) errors.push('PUBLISHED recipe requires reviewedAt');
    if (!recipe.license) errors.push('PUBLISHED recipe requires license');
    if (recipe.steps.length === 0) errors.push('PUBLISHED recipe requires at least one step');
    checkNutrition(recipe, opts, errors, warnings);
  }

  if (errors.length > 0) return { valid: false, errors };
  return { valid: true, recipe, warnings };
}

/** Publishable only with complete nutrition inside the band of at least one declared meal slot. */
function checkNutrition(recipe: Recipe, opts: ValidateOptions, errors: string[], warnings: string[]) {
  const nutrition = computeRecipeNutrition(recipe, opts.ingredients, opts.nutrition);
  if (!nutrition) {
    const missing = nutritionBlockers(recipe, opts.ingredients, opts.nutrition).join(", ");
    errors.push(`PUBLISHED recipe requires nutrition (blocked by: ${missing})`);
    return;
  }
  const slots = recipe.mealSlots.filter(isBandSlot);
  const missed = slots.filter((slot) => !slotFit(nutrition, slot).inBand);
  const kcal = Math.round(nutrition.kcal);
  if (missed.length === slots.length) {
    errors.push(`PUBLISHED recipe is outside every declared slot band (${kcal} kcal per serving)`);
  } else {
    for (const slot of missed) warnings.push(`${kcal} kcal per serving is outside the ${slot} band`);
  }
}
