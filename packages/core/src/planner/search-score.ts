import type { MealType } from "./slots";
import type { RecipeInfo } from "./search-index";
import type { WeightProfile } from "./search-types";

/** Soft weights. Cost is per GEL of marginal basket cost; effort is per active minute. */
export interface Weights {
  /** max appearances of one recipe per week (hard) */
  cap: number;
  /** min distinct recipes the option must use (hard, when reachable) */
  minDistinct: number;
  cost: number;
  effort: number;
  quick: number;
  leftover: number;
  cuisineRepeat: number;
  proteinRepeat: number;
  newCuisine: number;
  newProtein: number;
  hardSameDay: number;
  slotFit: number;
  season: number;
  overlap: number;
  soft: number;
  /** convex per-cooking-day load: spreads effort so heavy days pair with easy ones */
  balance: number;
  /** soft penalty for going past maxCookMinutesPerDay */
  overTime: number;
}

const BASE: Omit<Weights, "cap" | "minDistinct"> = {
  cost: 0, effort: 0, quick: 0, leftover: 0, cuisineRepeat: 0, proteinRepeat: 0,
  newCuisine: 0, newProtein: 0, hardSameDay: 0, slotFit: 0, season: 0, overlap: 0, soft: 0,
  balance: 0, overTime: 0,
};

export const PROFILES: Record<WeightProfile, Weights> = {
  LOWEST_CHECKOUT_COST: {
    ...BASE, cap: 2, minDistinct: 0, cost: 1, effort: 0.005, leftover: 0.05,
    cuisineRepeat: 0.3, proteinRepeat: 0.3, hardSameDay: 0.2, slotFit: 0.3, season: 0.1, overlap: 0.05, soft: 0.1,
    balance: 0.05, overTime: 2,
  },
  LOWEST_COOKING_EFFORT: {
    ...BASE, cap: 2, minDistinct: 5, cost: 0.05, effort: 0.1, quick: 1, leftover: 3,
    cuisineRepeat: 0.2, proteinRepeat: 0.2, hardSameDay: 1.5, slotFit: 1, season: 0.1, soft: 0.1,
    balance: 0.5, overTime: 5,
  },
  MORE_VARIETY: {
    ...BASE, cap: 1, minDistinct: 0, cost: 0.03, effort: 0.005, cuisineRepeat: 1.5, proteinRepeat: 1.5,
    newCuisine: 3, newProtein: 3, hardSameDay: 0.5, slotFit: 0.5, season: 0.2, soft: 0.2,
    balance: 0.1, overTime: 2,
  },
};

export const EMPTY_PENALTY = 1e6;

/** Running context the scorer reads; every field is O(1) to consult. */
export interface ScoreInput {
  r: RecipeInfo;
  mealType: MealType;
  leftover: boolean;
  marginalTetri: number;
  /** recipe ingredients already in the basket */
  shared: number;
  cuisineOnPrevDay: boolean;
  proteinOnPrevDay: boolean;
  cuisineSeen: boolean;
  proteinSeen: boolean;
  /** a hard recipe is already cooked on this cook day */
  hardOnCookDay: boolean;
  /** this new batch is being cooked on a designated cooking day (not quick-fresh on a non-cook day) */
  cookedOnCookDay: boolean;
  portableLunch: boolean;
  /** active minutes already planned on the cook day of this move */
  cookDayMinutes: number;
  /** this cook would push the cook day past maxCookMinutesPerDay */
  overLimit: boolean;
}

/** Score delta for one slot assignment (higher is better). O(1). */
export function moveScore(w: Weights, s: ScoreInput): number {
  const { r } = s;
  const cooks = !s.leftover;
  let v = -w.cost * (s.marginalTetri / 100);
  if (cooks) {
    v -= w.effort * r.recipe.activeMin;
    if (r.recipe.activeMin < 20) v += w.quick;
    if (r.hard && s.hardOnCookDay) v -= w.hardSameDay;
    if (s.mealType === "breakfast" && r.recipe.activeMin >= 20 && !s.cookedOnCookDay) v -= w.slotFit;
    const m0 = s.cookDayMinutes;
    const m1 = m0 + r.recipe.activeMin;
    v -= (w.balance * (m1 * m1 - m0 * m0)) / 3600;
    if (s.overLimit) v -= w.overTime;
  } else {
    v += w.leftover;
  }
  if (s.mealType === "lunch" && s.portableLunch && !r.portable) v -= w.slotFit;
  if (s.cuisineOnPrevDay) v -= w.cuisineRepeat;
  if (s.proteinOnPrevDay && r.protein !== "none") v -= w.proteinRepeat;
  if (!s.cuisineSeen) v += w.newCuisine;
  if (!s.proteinSeen) v += w.newProtein;
  v += w.season * r.seasonFit;
  v += w.overlap * Math.min(s.shared, 3);
  v += w.soft * r.softScore;
  return v;
}
