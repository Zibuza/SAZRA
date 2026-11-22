import type { MealType } from "./slots";
import type { RecipeIndex } from "./search-index";
import type { PackCoster } from "./search-cost";
import type { SearchConfig, UnfilledReason } from "./search-types";
import type { Weights } from "./search-score";
import { moveScore, EMPTY_PENALTY } from "./search-score";
import type { BeamState, Move } from "./search-state";
import { initialState, marginalCost, dayView, applyMove } from "./search-state";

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
  coster: PackCoster;
  isCookDay: boolean[];
  /** latest cooking day strictly before d, or -1 */
  lastCookBefore: number[];
  hasFridge: boolean;
  leftovers: boolean;
  /** null = soft budget; otherwise the absolute ceiling in tetri */
  ceiling: number | null;
  servings: number;
  portableLunch: boolean;
  config: SearchConfig;
}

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
    });
    out.push({
      parent, order: order++, score: s.score + delta, r, batch, cookDay,
      marginal: m.cost, unknownDelta: m.unknown, reason: null,
    });
  };

  // new batch: cooked today, assembled today (no-cook), or batch-cooked on the last cooking day
  for (const r of candidates) {
    if (s.count[r.idx]! >= w.cap || day - s.lastDay[r.idx]! < 2) continue;
    let cookDay = -1;
    if (r.noCook || ctx.isCookDay[day]) cookDay = day;
    else {
      const d = ctx.lastCookBefore[day]!;
      if (d >= 0 && ctx.hasFridge && day - d <= r.recipe.fridgeDays) cookDay = d;
    }
    if (cookDay >= 0) push(r, -1, cookDay);
  }
  // reheat an open batch
  if (ctx.leftovers && ctx.hasFridge) {
    for (let b = 0; b < s.batches.length; b++) {
      const { r, cookDay } = s.batches[b]!;
      if (s.count[r.idx]! >= w.cap || day - s.lastDay[r.idx]! < 2) continue;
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
