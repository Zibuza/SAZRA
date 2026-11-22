import type { Recipe, RecipeIngredient } from "../recipes/schema";
import type { Unit } from "../units";
import { convert } from "../units";
import type { CookSlot } from "./slots";

export interface IngredientDemand {
  ingredientId: string;
  /** quantity in base unit (g, ml, or pcs) — exact fraction, not yet rounded to packs */
  qty: number;
  unit: "g" | "ml" | "pcs";
}

/** Convert recipe ingredient qty to base unit (g, ml, pcs) */
function toBaseQty(ri: RecipeIngredient): { qty: number; unit: "g" | "ml" | "pcs" } {
  const u = ri.unit as Unit;
  switch (u) {
    case "g": return { qty: ri.qty, unit: "g" };
    case "kg": return { qty: ri.qty * 1000, unit: "g" };
    case "ml": return { qty: ri.qty, unit: "ml" };
    case "L": return { qty: ri.qty * 1000, unit: "ml" };
    case "pcs": return { qty: ri.qty, unit: "pcs" };
  }
}

/**
 * Aggregate ingredient demand across all cook slots.
 * demand = sum(qty * servings / baseServings) per cook slot, keeping exact fractions.
 * Reheated leftover slots are NOT passed here — they add no demand.
 */
export function computeDemand(cookSlots: CookSlot[]): IngredientDemand[] {
  const acc = new Map<string, { qty: number; unit: "g" | "ml" | "pcs" }>();

  for (const slot of cookSlots) {
    const scaleFactor = slot.servings / slot.recipe.baseServings;

    for (const ri of slot.recipe.ingredients) {
      if (ri.optional) continue; // optional ingredients are not demanded unless chosen

      const { qty: baseQty, unit: baseUnit } = toBaseQty(ri);
      const scaled = baseQty * scaleFactor;

      const existing = acc.get(ri.ingredientId);
      if (existing) {
        if (existing.unit !== baseUnit) {
          // incompatible units for same ingredient — should not happen with consistent data
          throw new Error(`Unit mismatch for ingredient ${ri.ingredientId}: ${existing.unit} vs ${baseUnit}`);
        }
        existing.qty += scaled;
      } else {
        acc.set(ri.ingredientId, { qty: scaled, unit: baseUnit });
      }
    }
  }

  return Array.from(acc.entries()).map(([ingredientId, { qty, unit }]) => ({
    ingredientId,
    qty,
    unit,
  }));
}
