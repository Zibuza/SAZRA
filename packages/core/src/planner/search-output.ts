import type { SearchContext } from "./search-beam";
import { QUICK_BREAKFAST_MIN } from "./search-beam";
import type { BeamState, MealNode } from "./search-state";
import type { PlanCookSlot, PlanDay, PlannedMeal, PlanSummary, SlotStatus } from "./search-types";
import { MEAL_ORDER } from "./search-types";

export interface PlanShape {
  cookSlots: PlanCookSlot[];
  meals: PlannedMeal[];
  days: PlanDay[];
  summary: PlanSummary;
}

/** Cook slots, typed meals, per-day cooking load and the weekly summary for the winning state. */
export function shapePlan(ctx: SearchContext, state: BeamState, nodes: MealNode[], uncoveredDates: Set<string>): PlanShape {
  const feeds = state.batches.map(() => new Set<string>());
  for (const n of nodes) feeds[n.batch]!.add(ctx.slots[n.slot]!.date);

  const slotOfBatch: PlanCookSlot[] = state.batches.map((b, i) => {
    const date = ctx.dateOf[b.cookDay]!;
    const quick = b.r.noCook || (b.firstMeal === "breakfast" && b.r.recipe.activeMin <= QUICK_BREAKFAST_MIN);
    return {
      id: `${date}:${b.r.recipe.id}`, date, mealType: b.firstMeal, recipe: b.r.recipe, servings: b.servings,
      type: quick || !ctx.isCookDay[b.cookDay] ? "quick" : "fresh",
      feeds: [...feeds[i]!].sort(),
    };
  });
  const cookSlots = [...slotOfBatch].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1
      : MEAL_ORDER.indexOf(a.mealType) - MEAL_ORDER.indexOf(b.mealType) || (a.recipe.id < b.recipe.id ? -1 : 1));

  const meals: PlannedMeal[] = nodes.map((n) => {
    const slot = ctx.slots[n.slot]!;
    const cs = slotOfBatch[n.batch]!;
    const leftover = cs.date !== slot.date;
    return {
      date: slot.date, mealType: slot.mealType, recipeId: n.r.recipe.id,
      kind: n.leftover ? "leftover" : "cook",
      type: leftover ? "leftover" : cs.type,
      cookDate: cs.date, cookSlotId: cs.id,
      ...(leftover ? { sourceCookSlotId: cs.id } : {}),
      scaledServings: cs.servings,
    };
  });

  const spanByCook = new Map(ctx.layout.spans.map((s) => [s.cookDate, s]));
  const minutes = new Map<string, number>();
  for (const cs of cookSlots) minutes.set(cs.date, (minutes.get(cs.date) ?? 0) + cs.recipe.activeMin);
  const dates = [...new Set([...ctx.slots.map((s) => s.date), ...ctx.layout.cooking])].sort();
  const filled = new Set(meals.map((m) => `${m.date}|${m.mealType}`));
  const days: PlanDay[] = dates.map((date) => {
    const span = spanByCook.get(date);
    const uncovered = uncoveredDates.has(date);
    const slotStatus: SlotStatus[] = ctx.slots.filter((s) => s.date === date).map((s) => ({
      mealType: s.mealType,
      status: filled.has(`${date}|${s.mealType}`) ? "PLANNED" : uncovered ? "UNCOVERED" : "UNFILLED",
    }));
    return {
      date,
      isCookingDay: span !== undefined,
      estimatedCookingMinutes: minutes.get(date) ?? 0,
      spans: span ? span.dates.join(",") : "",
      uncovered,
      slotStatus,
    };
  });

  const totalCookingMinutes = cookSlots.reduce((s, c) => s + c.recipe.activeMin, 0);
  const totalCookingDays = days.filter((d) => d.isCookingDay && d.estimatedCookingMinutes > 0).length;
  const summary: PlanSummary = {
    totalCookingDays,
    totalCookingMinutes,
    totalCookingHours: Math.round(totalCookingMinutes / 6) / 10,
    avgCookingMinutesPerCookingDay: totalCookingDays > 0 ? Math.round(totalCookingMinutes / totalCookingDays) : 0,
    distinctRecipes: new Set(meals.map((m) => m.recipeId)).size,
  };
  return { cookSlots, meals, days, summary };
}
