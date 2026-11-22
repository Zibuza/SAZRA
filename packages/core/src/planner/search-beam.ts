import type { MealType } from "./slots";
import type { RecipeIndex } from "./search-index";
import type { PackCoster } from "./search-cost";
import type { SearchConfig, UnfilledReason } from "./search-types";
import type { Weights } from "./search-score";
import { moveScore, EMPTY_PENALTY } from "./search-score";
import type { BeamState, Move } from "./search-state";
import { initialState, marginalCost, dayView, applyMove } from "./search-state";
import type { SpanLayout } from "./search-spans";

export interface SearchSlot {
  day: number;
  date: string;
  mealType: MealType;
}

export interface SearchContext {
  slots: SearchSlot[];
  days: number;
  /** calendar offset -> ISO date */
  dateOf: string[];
  index: RecipeIndex;
  layout: SpanLayout;
  coster: PackCoster;
  isCookDay: boolean[];
  /** cooking day of the span that feeds day d (latest cooking day <= d), or -1 */
  spanOf: number[];
  /** per cooking day: calendar days its span covers (cook day through last eating day) */
  spanLen: number[];
  /** fridge present and leftovers allowed: food may be eaten after the day it is made */
  storage: boolean;
  maxCookMin: number | null;
  /** null = soft budget; otherwise the absolute ceiling in tetri */
  ceiling: number | null;
  servings: number;
  portableLunch: boolean;
  config: SearchConfig;
}

/** breakfast this quick is made fresh even on a non-cooking day */
export const QUICK_BREAKFAST_MIN = 15;

function expand(ctx: SearchContext, w: Weights, s: BeamState, parent: number, slotIdx: number, out: Move[]): number {
  const { day, mealType } = ctx.slots[slotIdx]!;
  const candidates = ctx.index.byMeal.get(mealType) ?? [];
  const v = dayView(s, day);
  const target = Math.min(w.minDistinct, ctx.index.eligibleCount);
  const remaining = ctx.slots.length - slotIdx - 1;
  let order = 0;
  let budgetBlocked = false;

  const push = (r: (typeof candidates)[number], batch: number, cookDay: number) => {
    if (target > 0 && s.distinct + (s.count[r.idx] === 0 ? 1 : 0) + remaining < target) return;
    const m = marginalCost(s, r, ctx.servings, ctx.coster);
    if (ctx.ceiling !== null && (s.knownCost + m.cost > ctx.ceiling || s.unknown + m.unknown > 0)) {
      budgetBlocked = true;
      return;
    }
    const delta = moveScore(w, {
      r, mealType, leftover: batch >= 0, marginalTetri: m.cost, shared: m.shared,
      cuisineOnPrevDay: v.prevC.includes(r.recipe.cuisine),
      proteinOnPrevDay: v.prevP.includes(r.protein),
      cuisineSeen: s.cuisineSeen.has(r.recipe.cuisine),
      proteinSeen: s.proteinSeen.has(r.protein),
      hardOnCookDay: s.dayHard[cookDay]! > 0,
      portableLunch: ctx.portableLunch,
      cookDayMinutes: s.dayMin[cookDay]!,
      overLimit: batch < 0 && ctx.maxCookMin !== null && s.dayMin[cookDay]! + r.recipe.activeMin > ctx.maxCookMin,
    });
    out.push({
      parent, order: order++, score: s.score + delta, r, batch, cookDay,
      marginal: m.cost, unknownDelta: m.unknown, reason: null,
    });
  };

  const sd = ctx.spanOf[day]!;
  const cookedOnSpanDay = new Set<number>();
  for (const b of s.batches) if (b.cookDay === sd) cookedOnSpanDay.add(b.r.idx);

  // new batch: made today (cooking day, no-cook, quick breakfast) or cooked ahead on the span's cooking day
  for (const r of candidates) {
    if (s.count[r.idx]! >= w.cap || day - s.lastDay[r.idx]! < 2) continue;
    const quick = r.noCook || (mealType === "breakfast" && r.recipe.activeMin <= QUICK_BREAKFAST_MIN);
    let cookDay = -1;
    if (ctx.isCookDay[day] || quick) cookDay = day;
    else if (ctx.storage && sd >= 0 && day - sd <= r.recipe.fridgeDays) cookDay = sd;
    if (cookDay < 0) continue;
    if (cookDay === sd && cookedOnSpanDay.has(r.idx)) continue; // eat that batch again instead
    // a dish cooked on a cooking day must keep for the whole span it feeds
    if (ctx.storage && !quick && ctx.isCookDay[cookDay] && r.recipe.fridgeDays < ctx.spanLen[cookDay]! - 1) continue;
    push(r, -1, cookDay);
  }
  // eat a batch cooked on this span's cooking day again (next day or later, within fridgeDays)
  if (ctx.storage && sd >= 0) {
    for (let b = 0; b < s.batches.length; b++) {
      const { r, cookDay } = s.batches[b]!;
      if (cookDay !== sd || s.count[r.idx]! >= w.cap || day <= s.lastDay[r.idx]!) continue;
      if (day - cookDay > r.recipe.fridgeDays || !r.recipe.mealSlots.includes(mealType)) continue;
      push(r, b, cookDay);
    }
  }
  if (order > 0) return order;

  let reason: UnfilledReason = "VARIETY_LIMIT";
  if (candidates.length === 0) reason = "EMPTY_SLOT_NO_CANDIDATES";
  else if (!ctx.isCookDay[day]) reason = "NO_COOK_SOURCE";
  else if (budgetBlocked) reason = "BUDGET_LIMIT";
  out.push({
    parent, order: 0, score: s.score - EMPTY_PENALTY, r: null, batch: -1, cookDay: -1,
    marginal: 0, unknownDelta: 0, reason,
  });
  return 1;
}

function byScore(a: Move, b: Move): number {
  return b.score - a.score || a.parent - b.parent || a.order - b.order;
}

/** Deterministic beam search over chronological eat slots. */
export function runBeam(ctx: SearchContext, w: Weights): { state: BeamState; timedOut: boolean } {
  const { config } = ctx;
  let beam: BeamState[] = [initialState(ctx.index.recipeCount, ctx.index.ingredientIds.length, ctx.days)];
  let width = config.beamWidth;
  let iterations = 0;
  let timedOut = false;
  const t0 = Date.now();

  for (let i = 0; i < ctx.slots.length; i++) {
    const { day, mealType } = ctx.slots[i]!;
    const moves: Move[] = [];
    for (let p = 0; p < beam.length; p++) iterations += expand(ctx, w, beam[p]!, p, i, moves);
    moves.sort(byScore);
    beam = moves.slice(0, width).map((mv) => applyMove(beam[mv.parent]!, mv, i, day, mealType, ctx.servings));
    if (!timedOut && (iterations > config.maxIterations || Date.now() - t0 > config.timeBudgetMs)) {
      timedOut = true; // finish the best candidate greedily: never return an incomplete plan
      width = 1;
      beam = beam.slice(0, 1);
    }
  }
  if (w.cost >= 1) {
    // cheapest option: exact running basket cost decides among equally filled survivors
    beam = beam
      .map((s, rank) => ({ s, rank }))
      .sort((a, b) => b.s.filled - a.s.filled || a.s.unknown - b.s.unknown || a.s.knownCost - b.s.knownCost || a.rank - b.rank)
      .map((x) => x.s);
  }
  return { state: beam[0]!, timedOut };
}
