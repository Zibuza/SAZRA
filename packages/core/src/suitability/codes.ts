// Stable explanation codes for the suitability engine (spec 7).
// Georgian and English labels for these codes live in apps/mobile i18n, not here.
// Allergen / appliance / diet names are upper-cased; ingredient ids keep their
// exact catalog casing so they round-trip back to the catalog.

function up(s: string): string {
  return s.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "");
}

// Hard failures
export const NOT_PUBLISHED = "NOT_PUBLISHED";
export const NO_SERVINGS = "NO_SERVINGS";
export const COOKING_TIME_TOO_LONG = "COOKING_TIME_TOO_LONG";

export const excludedAllergen = (allergen: string): string => `EXCLUDED_ALLERGEN_${up(allergen)}`;
export const missingAppliance = (item: string): string => `MISSING_APPLIANCE_${up(item)}`;
export const excludedIngredient = (ingredientId: string): string =>
  `EXCLUDED_INGREDIENT_${ingredientId}`;
export const dietConflict = (diet: string): string => `DIET_CONFLICT_${up(diet)}`;

// Warnings
export const priceUnknownRequiredSku = (ingredientId: string): string =>
  `PRICE_UNKNOWN_REQUIRED_SKU_${ingredientId}`;

// Soft-score explanations
export const usesPantry = (ingredientId: string): string => `USES_PANTRY_${ingredientId}`;
export const softDislike = (ingredientId: string): string => `SOFT_DISLIKE_${ingredientId}`;
