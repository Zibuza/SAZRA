// Suitability engine (spec 7). Pure, deterministic. Safety-critical:
// an unknown allergen status is never treated as safe.
//
// evaluateRecipe runs the gates in spec order:
//   1. Content   — status PUBLISHED
//   2. Hard food — household allergens vs every ingredient (all components) and
//                  vs candidate SKU allergens; strict-mode unknown SKU status
//                  blocks; hard ingredient exclusions; diet from categories
//   3. Household — servings > 0
//   4. Equipment — every required item present
//   5. Time      — totalMin within the household hard cap, if one is set
//   6. Retail    — each mandatory ingredient has at least one SKU at the branch
//   7. Soft score 0..1 — cuisine match, soft dislikes, active minutes, pantry use

import type { IngredientCategory, Sku } from "../types";
import type { Recipe } from "../recipes/schema";
import {
  COOKING_TIME_TOO_LONG,
  NOT_PUBLISHED,
  NO_SERVINGS,
  dietConflict,
  excludedAllergen,
  excludedIngredient,
  missingAppliance,
  priceUnknownRequiredSku,
  softDislike,
  usesPantry,
} from "./codes";

export type Diet = "none" | "vegetarian" | "vegan" | "pescatarian";

export type Household = {
  /** allergens the household must avoid (absolute) */
  allergens: string[];
  /** hard exclusions by exact ingredient id */
  excludedIngredientIds: string[];
  diet: Diet;
  /** people the plan feeds */
  servings: number;
  /** appliances/equipment the household has */
  equipment: string[];
  /** hard cap on total cooking time in minutes, or null for no cap */
  maxTotalMin?: number | null;
  /** cuisines the household prefers (soft) */
  cuisinePreferences?: string[];
  /** ingredient ids the household dislikes (soft penalty, not a block) */
  softDislikeIngredientIds?: string[];
  /** strict mode: a SKU with allergen_status "unknown" can never be designated safe */
  strictAllergen?: boolean;
};

export type IngredientInfo = {
  allergens: string[];
  category: IngredientCategory;
};

export type SuitabilityContext = {
  /** ingredientId -> catalog allergens + category */
  ingredients: Map<string, IngredientInfo>;
  /** ingredientId -> candidate SKUs available at the branch */
  skusByIngredient: Map<string, Sku[]>;
};

export type Pantry = {
  /** ingredient ids confirmed present and not expired */
  confirmedIngredientIds: string[];
};

export type BudgetMode = {
  /** strict-verified budget: a mandatory ingredient with no SKU is a hard failure, not a warning */
  strictVerified?: boolean;
};

export type SuitabilityResult = {
  eligible: boolean;
  hardFailures: string[];
  warnings: string[];
  softScore: number;
  explanationCodes: string[];
  /** ingredientId -> SKU ids that passed the allergen filter (safe to price/offer) */
  safeSkuIdsByIngredient: Record<string, string[]>;
};

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

/** A SKU is safe only if none of its declared allergens are avoided and, in
 *  strict mode with allergens to avoid, its allergen status is not unknown. */
function skuIsSafe(sku: Sku, avoided: Set<string>, strict: boolean): boolean {
  if (avoided.size === 0) return true; // nothing to avoid
  for (const a of sku.allergens) {
    if (avoided.has(a)) return false;
  }
  if (strict && sku.allergen_status === "unknown") return false; // unknown is never safe
  return true;
}

function dietViolated(diet: Diet, categories: Set<IngredientCategory>): boolean {
  switch (diet) {
    case "vegetarian":
      return categories.has("meat") || categories.has("fish");
    case "vegan":
      return categories.has("meat") || categories.has("fish") || categories.has("dairy");
    case "pescatarian":
      return categories.has("meat");
    case "none":
      return false;
  }
}

export function evaluateRecipe(
  recipe: Recipe,
  household: Household,
  slot: string,
  context: SuitabilityContext,
  pantry: Pantry,
  budget: BudgetMode,
): SuitabilityResult {
  void slot; // slot is part of the contract; not a hard gate in MVP-0

  const hardFailures: string[] = [];
  const warnings: string[] = [];
  const safeSkuIdsByIngredient: Record<string, string[]> = {};

  const pushHard = (code: string) => {
    if (!hardFailures.includes(code)) hardFailures.push(code);
  };
  const pushWarn = (code: string) => {
    if (!warnings.includes(code)) warnings.push(code);
  };

  // --- Gate 1: content ---
  if (recipe.status !== "PUBLISHED") {
    pushHard(NOT_PUBLISHED);
    return {
      eligible: false,
      hardFailures,
      warnings,
      softScore: 0,
      explanationCodes: [...hardFailures],
      safeSkuIdsByIngredient,
    };
  }

  const avoided = new Set(household.allergens);
  const strict = household.strictAllergen === true;
  const excludedIds = new Set(household.excludedIngredientIds);

  // --- Gate 2: hard food rules (all components, including optional, for safety) ---
  // Ingredient-level allergens and hard exclusions.
  const blockedIngredientIds = new Set<string>();
  const categories = new Set<IngredientCategory>();
  for (const item of recipe.ingredients) {
    const info = context.ingredients.get(item.ingredientId);
    if (info) categories.add(info.category);

    if (excludedIds.has(item.ingredientId)) {
      pushHard(excludedIngredient(item.ingredientId));
      blockedIngredientIds.add(item.ingredientId);
    }
    for (const a of info?.allergens ?? []) {
      if (avoided.has(a)) {
        pushHard(excludedAllergen(a));
        blockedIngredientIds.add(item.ingredientId);
      }
    }
  }

  // Diet from ingredient categories.
  if (dietViolated(household.diet, categories)) {
    pushHard(dietConflict(household.diet));
  }

  // SKU-level allergen filter + retail coverage, for mandatory ingredients only.
  // Produces the safe-to-offer SKU set so an allergen-bearing substitute is never offered.
  for (const item of recipe.ingredients) {
    if (item.optional) continue; // only mandatory ingredients must be sourced
    if (blockedIngredientIds.has(item.ingredientId)) continue; // already a hard failure

    const candidates = context.skusByIngredient.get(item.ingredientId) ?? [];

    // --- Gate 6: retail (evaluated here with the candidate lookup) ---
    if (candidates.length === 0) {
      if (budget.strictVerified) pushHard(priceUnknownRequiredSku(item.ingredientId));
      else pushWarn(priceUnknownRequiredSku(item.ingredientId));
      continue;
    }

    const safe = candidates.filter((s) => skuIsSafe(s, avoided, strict));
    if (safe.length === 0) {
      // No SKU can be designated safe: report every allergen we could not clear.
      const offending = new Set<string>();
      for (const s of candidates) {
        for (const a of household.allergens) {
          if (s.allergens.includes(a)) offending.add(a);
        }
        if (strict && avoided.size > 0 && s.allergen_status === "unknown") {
          for (const a of household.allergens) offending.add(a);
        }
      }
      for (const a of offending) pushHard(excludedAllergen(a));
      continue;
    }
    safeSkuIdsByIngredient[item.ingredientId] = safe.map((s) => s.id);
  }

  // --- Gate 3: household ---
  if (household.servings <= 0) pushHard(NO_SERVINGS);

  // --- Gate 4: equipment ---
  const owned = new Set(household.equipment);
  for (const required of recipe.equipment.required) {
    if (!owned.has(required)) pushHard(missingAppliance(required));
  }

  // --- Gate 5: time ---
  if (
    household.maxTotalMin !== null &&
    household.maxTotalMin !== undefined &&
    recipe.totalMin > household.maxTotalMin
  ) {
    pushHard(COOKING_TIME_TOO_LONG);
  }

  // --- Gate 7: soft score (0..1) ---
  const softCodes: string[] = [];
  let softScore = 0.5;

  const uniqueIngredientIds = new Set(recipe.ingredients.map((i) => i.ingredientId));
  const prefs = new Set(household.cuisinePreferences ?? []);
  const dislikes = new Set(household.softDislikeIngredientIds ?? []);
  const confirmed = new Set(pantry.confirmedIngredientIds);

  if (prefs.has(recipe.cuisine)) softScore += 0.2;
  softScore += clamp((60 - recipe.activeMin) / 60, 0, 1) * 0.2;

  let pantryBonus = 0;
  for (const id of uniqueIngredientIds) {
    if (confirmed.has(id)) {
      softCodes.push(usesPantry(id));
      pantryBonus += 0.1;
    }
  }
  softScore += Math.min(pantryBonus, 0.2);

  for (const id of uniqueIngredientIds) {
    if (dislikes.has(id)) {
      softCodes.push(softDislike(id));
      softScore -= 0.15;
    }
  }
  softScore = clamp(softScore, 0, 1);

  const eligible = hardFailures.length === 0;
  const explanationCodes = [...hardFailures, ...warnings, ...softCodes];

  return { eligible, hardFailures, warnings, softScore, explanationCodes, safeSkuIdsByIngredient };
}
