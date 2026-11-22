import { RecipeSchema } from "./schema";
import type { Recipe } from "./schema";

export type ValidationResult =
  | { valid: true; recipe: Recipe }
  | { valid: false; errors: string[] };

export interface ValidateOptions {
  /** ingredientId → allergen[] map from catalog */
  ingredientAllergens: Map<string, string[]>;
  /** set of all known ingredient ids */
  ingredientIds: Set<string>;
}

export function validateRecipe(raw: unknown, opts: ValidateOptions): ValidationResult {
  const parsed = RecipeSchema.safeParse(raw);
  if (!parsed.success) {
    return { valid: false, errors: parsed.error.issues.map(i => i.message) };
  }

  const recipe = parsed.data;
  const errors: string[] = [];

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
  }

  if (errors.length > 0) return { valid: false, errors };
  return { valid: true, recipe };
}
