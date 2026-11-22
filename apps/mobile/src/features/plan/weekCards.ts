import type { PlanRevision, SerializedCookSlot } from "../../store";
import type { MealSlotType } from "../../../../../packages/core/src/planner/search";

export interface DayCard {
  key: string;
  /** what the card shows (servings = cooked batch size) */
  slot: SerializedCookSlot;
  /** the cook slot a swap replaces */
  swapSlot: SerializedCookSlot;
  type?: MealSlotType;
  cookDate?: string;
  cookSlotId?: string;
}

/** Cards per date: eaten meals when the revision has them, else the legacy cook slots. */
export function cardsByDate(revision: PlanRevision): Map<string, DayCard[]> {
  const map = new Map<string, DayCard[]>();
  const add = (date: string, card: DayCard) => map.set(date, [...(map.get(date) ?? []), card]);
  for (const d of revision.days ?? []) map.set(d.date, []);
  if (revision.meals) {
    const byId = new Map(revision.cookSlots.filter((c) => c.id).map((c) => [c.id!, c]));
    for (const m of revision.meals) {
      const slot: SerializedCookSlot = {
        date: m.date, mealType: m.mealType, recipeId: m.recipeId,
        recipeTitle_ka: m.recipeTitle_ka, recipeTitle_en: m.recipeTitle_en, servings: m.scaledServings,
      };
      add(m.date, {
        key: `${m.date}-${m.mealType}-${m.recipeId}`, slot, swapSlot: byId.get(m.cookSlotId) ?? slot,
        type: m.type, cookDate: m.cookDate, cookSlotId: m.cookSlotId,
      });
    }
    // Cook-only days have no eating meals; show ALL their cook slots directly.
    // The length===0 guard was blocking every cook slot after the first on the same date.
    const datesWithMeals = new Set(revision.meals.map((m) => m.date));
    for (const s of revision.cookSlots) {
      if (!datesWithMeals.has(s.date)) {
        add(s.date, { key: `${s.date}-${s.mealType}-${s.recipeId}`, slot: s, swapSlot: s, type: s.type ?? "fresh", cookSlotId: s.id });
      }
    }
  } else {
    for (const s of revision.cookSlots) add(s.date, { key: `${s.date}-${s.mealType}-${s.recipeId}`, slot: s, swapSlot: s, cookSlotId: s.id });
  }
  return map;
}
