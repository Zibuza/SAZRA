import type { RecipeIngredient } from "../recipes/schema";
import type { MealType } from "./slots";
import type { SwapCookSlot } from "./swap";

/** One cooked batch in the plan that demands a given ingredient. */
export interface AffectedSlot {
  /** swap key: cook slot id, or "date|mealType" for slots without ids */
  slotKey: string;
  date: string;
  mealType: MealType;
  /** meal types the batch is eaten as */
  eatenAs: MealType[];
  /** eating dates the batch feeds */
  feeds: string[];
  recipeId: string;
  recipeTitle_ka: string;
  recipeTitle_en: string;
  /** quantity this batch needs, in base units, scaled to its servings */
  qty: number;
  unit: "g" | "ml" | "pcs";
}

function toBase(ri: RecipeIngredient): { qty: number; unit: "g" | "ml" | "pcs" } {
  switch (ri.unit) {
    case "kg": return { qty: ri.qty * 1000, unit: "g" };
    case "L": return { qty: ri.qty * 1000, unit: "ml" };
    case "ml": return { qty: ri.qty, unit: "ml" };
    case "pcs": return { qty: ri.qty, unit: "pcs" };
    default: return { qty: ri.qty, unit: "g" };
  }
}

/**
 * Every cook slot in the plan whose recipe demands `ingredientId`, in plan order.
 * Optional uses are skipped: they put nothing on the grocery list.
 * Quantities follow computeDemand: qty × servings / baseServings, in base units.
 */
export function getAffectedRecipes(
  plan: { cookSlots: readonly SwapCookSlot[] },
  ingredientId: string,
): AffectedSlot[] {
  const out: AffectedSlot[] = [];
  for (const slot of plan.cookSlots) {
    const uses = slot.recipe.ingredients.filter((ri) => ri.ingredientId === ingredientId && !ri.optional);
    if (uses.length === 0) continue;
    const scale = slot.servings / slot.recipe.baseServings;
    let qty = 0;
    let unit: AffectedSlot["unit"] = "g";
    for (const ri of uses) {
      const base = toBase(ri);
      qty += base.qty * scale;
      unit = base.unit;
    }
    out.push({
      slotKey: slot.id ?? `${slot.date}|${slot.mealType}`,
      date: slot.date,
      mealType: slot.mealType,
      eatenAs: slot.eatenAs ?? [slot.mealType],
      feeds: slot.feeds ?? [slot.date],
      recipeId: slot.recipe.id,
      recipeTitle_ka: slot.recipe.title_ka,
      recipeTitle_en: slot.recipe.title_en,
      qty,
      unit,
    });
  }
  return out;
}

/** True when the recipe lists any of these ingredients, optional and garnish uses included. */
export function recipeUsesAny(recipe: { ingredients: readonly RecipeIngredient[] }, ingredientIds: ReadonlySet<string>): boolean {
  return recipe.ingredients.some((ri) => ingredientIds.has(ri.ingredientId));
}
