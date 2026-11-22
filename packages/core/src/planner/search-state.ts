import type { MealType } from "./slots";
import type { RecipeInfo } from "./search-index";
import type { PackCoster } from "./search-cost";
import type { UnfilledReason } from "./search-types";

export interface Batch {
  r: RecipeInfo;
  cookDay: number;
  firstMeal: MealType;
  servings: number;
}

export interface MealNode {
  slot: number;
  r: RecipeInfo;
  leftover: boolean;
  batch: number;
  prev: MealNode | null;
}

export interface UnfilledNode {
  slot: number;
  reason: UnfilledReason;
  prev: UnfilledNode | null;
}

/** Beam candidate with running totals, so each extension is scored in O(1) per slot. */
export interface BeamState {
  score: number;
  filled: number;
  distinct: number;
  knownCost: number;
  unknown: number;
  need: Float64Array;
  count: Uint8Array;
  lastDay: Int16Array;
  batches: Batch[];
  dayHard: Uint8Array;
  /** active cooking minutes already planned per calendar day */
  dayMin: Uint16Array;
  day: number;
  prevCuisines: string[];
  curCuisines: string[];
  prevProteins: string[];
  curProteins: string[];
  cuisineSeen: Map<string, number>;
  proteinSeen: Map<string, number>;
  meals: MealNode | null;
  unfilled: UnfilledNode | null;
}

export interface Move {
  parent: number;
  order: number;
  score: number;
  r: RecipeInfo | null;
  /** -1 = new batch, otherwise index of the batch eaten again */
  batch: number;
  cookDay: number;
  marginal: number;
  unknownDelta: number;
  reason: UnfilledReason | null;
}

export function initialState(recipes: number, ingredients: number, days: number): BeamState {
  return {
    score: 0, filled: 0, distinct: 0, knownCost: 0, unknown: 0,
    need: new Float64Array(ingredients), count: new Uint8Array(recipes),
    lastDay: new Int16Array(recipes).fill(-100), batches: [], dayHard: new Uint8Array(days), dayMin: new Uint16Array(days),
    day: -1, prevCuisines: [], curCuisines: [], prevProteins: [], curProteins: [],
    cuisineSeen: new Map(), proteinSeen: new Map(), meals: null, unfilled: null,
  };
}

/** Marginal whole-pack cost of adding `servings` of r to the basket already in `s`. */
export function marginalCost(s: BeamState, r: RecipeInfo, servings: number, coster: PackCoster) {
  let cost = 0;
  let unknown = 0;
  let shared = 0;
  for (const { ing, perServing } of r.ings) {
    const old = s.need[ing]!;
    if (old > 0) shared++;
    const c0 = coster.cost(ing, old);
    const c1 = coster.cost(ing, old + perServing * servings);
    if (c0 !== null && c1 === null) unknown++;
    else if (c0 !== null && c1 !== null) cost += c1 - c0;
  }
  return { cost, unknown, shared };
}

/** Cuisines/proteins eaten on the previous and the current day, as seen from `day`. */
export function dayView(s: BeamState, day: number) {
  if (s.day === day) return { prevC: s.prevCuisines, curC: s.curCuisines, prevP: s.prevProteins, curP: s.curProteins };
  if (s.day === day - 1) return { prevC: s.curCuisines, curC: [], prevP: s.curProteins, curP: [] };
  return { prevC: [], curC: [], prevP: [], curP: [] };
}

function bump(m: Map<string, number>, k: string): Map<string, number> {
  const n = new Map(m);
  n.set(k, (n.get(k) ?? 0) + 1);
  return n;
}

/** Materialise a surviving move into a new state (copy-on-write; only beam survivors pay this). */
export function applyMove(
  p: BeamState, mv: Move, slot: number, day: number, mealType: MealType, servings: number,
): BeamState {
  const s: BeamState = { ...p, score: mv.score };
  const v = dayView(p, day);
  s.day = day;
  s.prevCuisines = v.prevC;
  s.prevProteins = v.prevP;
  s.curCuisines = v.curC;
  s.curProteins = v.curP;
  if (!mv.r) {
    s.unfilled = { slot, reason: mv.reason!, prev: p.unfilled };
    return s;
  }
  const r = mv.r;
  s.filled = p.filled + 1;
  s.knownCost = p.knownCost + mv.marginal;
  s.unknown = p.unknown + mv.unknownDelta;
  s.need = p.need.slice();
  for (const { ing, perServing } of r.ings) s.need[ing] = s.need[ing]! + perServing * servings;
  s.count = p.count.slice();
  if (s.count[r.idx] === 0) s.distinct = p.distinct + 1;
  s.count[r.idx]! += 1;
  s.lastDay = p.lastDay.slice();
  s.lastDay[r.idx] = day;
  s.batches = p.batches.slice();
  let batch = mv.batch;
  if (batch < 0) {
    batch = s.batches.length;
    s.batches.push({ r, cookDay: mv.cookDay, firstMeal: mealType, servings });
    s.dayMin = p.dayMin.slice();
    s.dayMin[mv.cookDay] = p.dayMin[mv.cookDay]! + r.recipe.activeMin;
    if (r.hard) {
      s.dayHard = p.dayHard.slice();
      s.dayHard[mv.cookDay]! += 1;
    }
  } else {
    const b = s.batches[batch]!;
    s.batches[batch] = { ...b, servings: b.servings + servings };
  }
  s.curCuisines = [...v.curC, r.recipe.cuisine];
  s.curProteins = [...v.curP, r.protein];
  s.cuisineSeen = bump(p.cuisineSeen, r.recipe.cuisine);
  s.proteinSeen = bump(p.proteinSeen, r.protein);
  s.meals = { slot, r, leftover: mv.batch >= 0, batch, prev: p.meals };
  return s;
}
