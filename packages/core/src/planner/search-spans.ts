import type { RecipeIndex, RecipeInfo } from "./search-index";
import type { CookingSpan, PlanNote, UncoveredDay } from "./search-types";

const DAY_MS = 86_400_000;
const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS);

/** spans shorter than this are never flagged as too long */
export const LONG_SPAN_DAYS = 5;

export interface SpanLayout {
  /** eating dates, with days before the first cooking day rolled into the last span */
  dates: string[];
  cooking: string[];
  spans: CookingSpan[];
}

/**
 * Cooking spans: each cooking day feeds the eating days up to the day before the next cooking day.
 * The week is a cycle: eating days before the first cooking day move +7 days so the last cooking
 * day feeds them (cook Tue/Thu/Sat, eat Mon..Sun -> Sat feeds Sat, Sun and the next Mon).
 */
export function layoutSpans(eatDates: string[], cookingDates: string[]): SpanLayout {
  const sorted = [...new Set(eatDates)].sort();
  const cooking = [...new Set(cookingDates)].sort();
  if (cooking.length === 0) return { dates: sorted, cooking, spans: [] };
  const first = cooking[0]!;
  const last = cooking[cooking.length - 1]!;
  const taken = new Set(sorted);
  const dates = sorted
    .map((d) => {
      if (d >= first) return d;
      const rolled = addDays(d, 7);
      return rolled > last && !taken.has(rolled) ? rolled : d;
    })
    .sort();
  const spans = cooking.map((cookDate, i) => {
    const next = cooking[i + 1];
    const fed = dates.filter((d) => d >= cookDate && (next === undefined || d < next));
    return { cookDate, dates: fed, days: fed.length };
  });
  return { dates, cooking, spans };
}

/** Calendar days a dish cooked on the span's cooking day must keep: cook day through last eating day. */
export function spanCalendarDays(span: CookingSpan): number {
  const lastEat = span.dates[span.dates.length - 1];
  return lastEat === undefined ? 1 : daysBetween(span.cookDate, lastEat) + 1;
}

function cookedRecipes(index: RecipeIndex): RecipeInfo[] {
  const seen = new Map<number, RecipeInfo>();
  for (const list of index.byMeal.values()) for (const r of list) if (!r.noCook) seen.set(r.idx, r);
  return [...seen.values()];
}

/** Longest fridge life among cookable recipes: the furthest a cooked batch can reach past its cooking day. */
function maxFridgeReach(cooked: RecipeInfo[]): number {
  return cooked.reduce((m, r) => Math.max(m, r.recipe.fridgeDays), 0);
}

/**
 * Eating days the chosen cooking days cannot feed. A day is uncovered when it is not its own cooking day
 * and sits more fridge-days past its feeding cooking day than any cookable recipe keeps. Leftovers must be
 * available (storage) for coverage to be a question at all; without a fridge the NO_FRIDGE note applies instead.
 */
export function uncoveredDays(layout: SpanLayout, index: RecipeIndex, storage: boolean): UncoveredDay[] {
  if (!storage) return [];
  const maxKeep = maxFridgeReach(cookedRecipes(index));
  const out: UncoveredDay[] = [];
  for (const span of layout.spans) {
    for (const d of span.dates) {
      if (d === span.cookDate) continue;
      const gap = daysBetween(span.cookDate, d);
      if (gap <= maxKeep) continue;
      out.push({
        date: d,
        cookDate: span.cookDate,
        gap,
        reason: `${d} is ${gap} days after cooking day ${span.cookDate}, but no eligible recipe keeps longer than ${maxKeep} day(s).`,
      });
    }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Request-level warnings about the cooking rhythm, each with a plain explanation. */
export function spanNotes(layout: SpanLayout, index: RecipeIndex, storage: boolean, hasFridge: boolean): PlanNote[] {
  const notes: PlanNote[] = [];
  const cookSet = new Set(layout.cooking);
  const eatOnly = layout.dates.filter((d) => !cookSet.has(d));
  if (!hasFridge && eatOnly.length > 0) {
    notes.push({
      code: "NO_FRIDGE_COOKING_DAYS_SHORT",
      message: `No fridge: leftovers are disabled, so ${eatOnly.length} eating day(s) without cooking can only get no-cook or quick breakfast meals.`,
      dates: eatOnly,
    });
  }
  if (!storage) return notes;

  const cooked = cookedRecipes(index);
  const multiDay = layout.spans.filter((s) => spanCalendarDays(s) > 1);
  if (multiDay.length > 0 && cooked.length > 0 && cooked.every((r) => r.recipe.fridgeDays === 0)) {
    notes.push({
      code: "LEFTOVER_IMPOSSIBLE",
      message: "Every eligible recipe has fridgeDays=0, so nothing cooked can be eaten on a later day. Choose every eating day as a cooking day.",
      dates: multiDay.flatMap((s) => s.dates.slice(1)),
    });
  }
  const maxKeep = maxFridgeReach(cooked);
  for (const span of layout.spans) {
    const unreachable = span.dates.filter((d) => d !== span.cookDate && daysBetween(span.cookDate, d) > maxKeep);
    if (unreachable.length > 0) {
      const gap = daysBetween(span.cookDate, unreachable[0]!);
      notes.push({
        code: "EATING_DAYS_UNCOVERED",
        message: `${unreachable.length} eating day(s) are ${gap}+ days after cooking day ${span.cookDate}; no eligible recipe keeps more than ${maxKeep} day(s). Add a cooking day closer to those dates.`,
        cookDate: span.cookDate,
        dates: unreachable,
      });
    }

    if (span.days < LONG_SPAN_DAYS) continue;
    const need = spanCalendarDays(span) - 1;
    const keeping = cooked.filter((r) => r.recipe.fridgeDays >= need).length;
    if (keeping < 2 * span.days) {
      notes.push({
        code: "SPAN_TOO_LONG_LIMITED_OPTIONS",
        message: `Cooking on ${span.cookDate} feeds ${span.days} days; only ${keeping} recipe(s) keep ${need}+ days in the fridge.`,
        cookDate: span.cookDate,
        dates: span.dates,
      });
    }
  }
  return notes;
}
