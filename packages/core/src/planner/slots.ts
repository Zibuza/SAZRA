import type { Recipe } from "../recipes/schema";

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export interface HouseholdConfig {
  adults: number;
  children: number;
  /** fraction of an adult portion a child eats; default 0.6 */
  childFactor?: number;
  hasFridge: boolean;
}

export interface PlanRequest {
  /** ISO date strings, 7 days */
  dates: string[];
  mealTypes: MealType[];
  household: HouseholdConfig;
}

/** A slot where food is eaten */
export interface EatSlot {
  date: string;
  mealType: MealType;
  /** servings to eat at this slot; replaces household default if set */
  servingOverride?: number;
}

/** A slot where cooking happens */
export interface CookSlot {
  date: string;
  mealType: MealType;
  recipe: Recipe;
  /** how many servings this cook produces */
  servings: number;
}

/** A reheated leftover slot — no ingredient demand */
export interface LeftoverSlot {
  date: string;
  mealType: MealType;
  /** which cook slot this leftover comes from */
  cookDate: string;
  cookMealType: MealType;
  servings: number;
}

export type Slot = CookSlot | LeftoverSlot;

export const INFEASIBLE_NO_FRIDGE = "INFEASIBLE_NO_FRIDGE";
export const INFEASIBLE_LEFTOVER_EXPIRED = "INFEASIBLE_LEFTOVER_EXPIRED";

export interface SlotsResult {
  eatSlots: EatSlot[];
  cookSlots: CookSlot[];
  leftoverSlots: LeftoverSlot[];
}

export interface SlotsError {
  code: typeof INFEASIBLE_NO_FRIDGE | typeof INFEASIBLE_LEFTOVER_EXPIRED;
  message: string;
}

/** Compute household servings from config */
export function householdServings(household: HouseholdConfig): number {
  const childFactor = household.childFactor ?? 0.6;
  return household.adults + household.children * childFactor;
}

/** Expand a request into eat slots (no recipe assigned) */
export function expandEatSlots(request: PlanRequest): EatSlot[] {
  const slots: EatSlot[] = [];
  for (const date of request.dates) {
    for (const mealType of request.mealTypes) {
      slots.push({ date, mealType });
    }
  }
  return slots;
}

/**
 * Build cook and leftover slots given eat slots and a recipe assignment.
 * cookAssignments maps "date|mealType" → recipe for slots that cook.
 * Returns an error if leftovers are used without a fridge or past fridgeDays.
 */
export function buildCookAndLeftoverSlots(
  eatSlots: EatSlot[],
  cookAssignments: Map<string, Recipe>,
  household: HouseholdConfig
): SlotsResult | SlotsError {
  const servings = householdServings(household);

  const cookSlots: CookSlot[] = [];
  const leftoverSlots: LeftoverSlot[] = [];
  const servedFromCook = new Map<string, number>(); // cookKey → servings remaining

  for (const eat of eatSlots) {
    const key = `${eat.date}|${eat.mealType}`;
    const slotServings = eat.servingOverride ?? servings;
    const recipe = cookAssignments.get(key);

    if (recipe) {
      cookSlots.push({ date: eat.date, mealType: eat.mealType, recipe, servings: slotServings });
      servedFromCook.set(key, slotServings);
    } else {
      // find a valid leftover source
      const source = findLeftoverSource(
        eat.date,
        eat.mealType,
        cookAssignments,
        household,
        cookSlots
      );

      if (source) {
        if (!household.hasFridge) {
          return { code: INFEASIBLE_NO_FRIDGE, message: "Household has no fridge; cannot store leftovers" };
        }

        const daysDiff = daysBetween(source.date, eat.date);
        if (daysDiff > source.recipe.fridgeDays) {
          return {
            code: INFEASIBLE_LEFTOVER_EXPIRED,
            message: `Leftover of "${source.recipe.id}" on ${eat.date} is ${daysDiff} days after cooking on ${source.date}, exceeds fridgeDays=${source.recipe.fridgeDays}`,
          };
        }

        leftoverSlots.push({
          date: eat.date,
          mealType: eat.mealType,
          cookDate: source.date,
          cookMealType: source.mealType,
          servings: slotServings,
        });
      }
    }
  }

  return { eatSlots, cookSlots, leftoverSlots };
}

function findLeftoverSource(
  eatDate: string,
  eatMealType: MealType,
  cookAssignments: Map<string, Recipe>,
  _household: HouseholdConfig,
  cookSlots: CookSlot[]
): CookSlot | undefined {
  // look for the most recent cook slot with matching mealType and valid fridge window
  const candidates = cookSlots.filter((c) => c.mealType === eatMealType && c.date < eatDate);
  if (candidates.length === 0) return undefined;
  // pick the most recent
  candidates.sort((a, b) => (a.date > b.date ? -1 : 1));
  return candidates[0];
}

function daysBetween(from: string, to: string): number {
  return Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000);
}
