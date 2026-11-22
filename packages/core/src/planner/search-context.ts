import { householdServings } from "./slots";
import type { buildRecipeIndex } from "./search-index";
import { PackCoster } from "./search-cost";
import type { SearchContext, SearchSlot } from "./search-beam";
import type { GeneratePlansRequest } from "./search-types";
import { DEFAULT_CONFIG, MEAL_ORDER } from "./search-types";
import { layoutSpans, spanCalendarDays } from "./search-spans";

const DAY_MS = 86_400_000;

export function buildContext(req: GeneratePlansRequest, index: ReturnType<typeof buildRecipeIndex>): SearchContext {
  const layout = layoutSpans(req.dates, req.cookingDates ?? req.dates);
  const { dates, cooking } = layout;
  const all = [...dates, ...cooking].sort();
  const base = Date.parse(all[0]!);
  const offset = (d: string) => Math.round((Date.parse(d) - base) / DAY_MS);
  const days = offset(all[all.length - 1]!) + 1;
  const dateOf = Array.from({ length: days }, (_, i) => new Date(base + i * DAY_MS).toISOString().slice(0, 10));

  const isCookDay = new Array<boolean>(days).fill(false);
  const spanLen = new Array<number>(days).fill(1);
  for (const s of layout.spans) {
    isCookDay[offset(s.cookDate)] = true;
    spanLen[offset(s.cookDate)] = spanCalendarDays(s);
  }
  const spanOf: number[] = [];
  let last = -1;
  for (let d = 0; d < days; d++) {
    if (isCookDay[d]) last = d;
    spanOf.push(last);
  }

  const mealTypes = MEAL_ORDER.filter((m) => req.mealTypes.includes(m));
  const slots: SearchSlot[] = dates.flatMap((date) => mealTypes.map((mealType) => ({ day: offset(date), date, mealType })));
  const strict = req.budgetMode === "strict";
  return {
    slots, days, dateOf, index, layout,
    coster: new PackCoster(req, index.ingredientIds),
    isCookDay, spanOf, spanLen,
    storage: req.household.hasFridge && (req.leftovers ?? true),
    maxCookMin: req.maxCookMinutesPerDay ?? null,
    ceiling: strict ? req.budgetTetri - (req.contingencyTetri ?? 0) : null,
    servings: householdServings(req.household),
    portableLunch: req.portableLunch === true,
    config: { ...DEFAULT_CONFIG, ...req.config },
  };
}
