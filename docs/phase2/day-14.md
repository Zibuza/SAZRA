# Day 14: A planner that feeds people properly

Goal: the weekly plan gives each adult realistic meals: no 250 kcal salad as a dinner, days close to a
normal amount of food for the meals chosen, enough protein and vegetables across the week, and moderate
salt. The app shows these numbers plainly, as a general guide, never as a medical target.

Claude Code budget: target 7%, stop at 9%. API usage: none.

## S14.1 Nutrition-aware planning (claude-opus-5-5, High)

This changes the planner's core scoring, so it runs on Opus.

Build in packages/core/src/planner/:
- Catalog load computes nutrition for each recipe once (computeRecipeNutrition) and caches it in the
  indexed recipe maps; nothing is recomputed inside the beam loop.
- Hard rule: a recipe is eligible for a slot only if slotFit(nutrition, slot).inBand. Recipes with null
  nutrition are not eligible. This rule sits next to the meal-type and allergen gates.
- Soft scoring, kept O(1) per assignment with running totals per day: energy ratio (actual per adult over
  the selected slots' share of 2,000 kcal; penalty below 0.8 and above 1.25, growing with distance),
  protein below 70% of its share of 50 g, vegetables and fruit toward their share of 400 g (reward, capped),
  salt above its share of 5 g. Leftover and quick meals count with their recipe's per-serving values.
- Weights live in the existing per-option weight sets: nutrition weight 0.5 on LOWEST_CHECKOUT_COST,
  0.75 on LOWEST_COOKING_EFFORT, 1.0 on MORE_VARIETY. Reference values come from a config object, not
  constants scattered in code.
- Output additions: per eating day { kcalPerAdult, proteinPerAdultG, vegFruitPerAdultG, saltPerAdultG,
  notes[] } with LOW_ENERGY_DAY, HIGH_ENERGY_DAY, LOW_PROTEIN_DAY, HIGH_SALT_DAY; per plan the weekly
  averages and the count of days in range. Uncovered days have no nutrition numbers.
- No child targets: numbers are per adult portion only.

Tests (write first):
- T1 a recipe of 250 kcal per serving never fills a lunch or dinner slot.
- T2 with enough recipes, every eating day of the MORE_VARIETY plan has energy ratio between 0.8 and 1.25.
- T3 with only light recipes available, the plan still completes and marks LOW_ENERGY_DAY instead of failing.
- T4 a recipe with null nutrition is never selected.
- T5 nutrition never overrides allergen, equipment, diet or the twice-per-week cap.
- T6 same input gives the same plan.
- T7 LOWEST_CHECKOUT_COST total stays ≤ the other options with the same slot coverage.
- T8 150 recipes × 21 slots completes all three options in under 3 seconds.
- T9 only dinners selected: the reference is the dinner share (600 kcal), not 2,000.
- T10 all existing search, coverage and slot tests still pass.

Run /clear, set claude-opus-5-5 with High effort, then paste:

```
Ticket S14.1. Read the S14.1 section of docs/phase2/day-14.md and the "Nutrition" section of
docs/phase2/architecture-ai.md. Read packages/core/src/planner/search.ts, search-beam.ts,
search-score.ts and the exports of nutrition/. Plan in under 15 lines and wait for my OK.
Write T1–T9 first in packages/core/test/search-nutrition.test.ts with small fixtures. Keep scoring O(1)
per assignment with running totals. Do not loosen any existing hard rule.
Run only: npm test -w @sazra/core -- search slots nutrition
Done when all pass and typecheck is clean. Update docs/PROGRESS.md, commit, stop.
```

When it shows its plan, paste it to me before you approve.

## S14.2 Nutrition in the app (claude-sonnet-5-5, Medium)

Build:
- Recipe detail: a nutrition strip per adult serving, "≈ 620 კკალ · ცილა 32 გ · მარილი 1.6 გ", with a
  small "i" that explains: approximate values from USDA FoodData Central, raw ingredient weights,
  cooking losses not counted, a general guide and not personal advice.
- Week view day header: "≈ 1 850 კკალ ზრდასრულზე" for the meals in the plan that day, plus a short note
  when the planner set LOW_ENERGY_DAY or HIGH_SALT_DAY. Collapsed day rows show the same number.
- Plan summary card: "N of M days in the usual range for the chosen meals" and weekly averages of energy,
  protein and vegetables per adult.
- About screen: "Nutrition data: USDA FoodData Central" and the same general-guide sentence.
- No numbers for children, no goals, no health claims. Numbers have "≈" and text labels, not color only.

Run /clear, set claude-sonnet-5-5 with Medium effort, then paste:

```
Ticket S14.2. Read the S14.2 section of docs/phase2/day-14.md. Read the exports of
packages/core/src/nutrition/ and the planner result types. Work only in apps/mobile/src/features/plan/,
apps/mobile/src/features/recipes/, the About screen and the i18n files. Use src/ui components.
Run npm run typecheck. Update docs/PROGRESS.md, commit, stop.
```

## Check (manual, 20 min)

Generate plans for three households (1 adult; 2 adults + 1 child; 4 adults, dinners only) and look at the
day numbers. A normal 3-meal day for an adult should read roughly 1,600–2,500 kcal. If plans are
consistently light, the recipes are under-portioned: fix them in review, not by loosening the bands.

## End of day

/usage, log it, push.
