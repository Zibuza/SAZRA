# Day 4: The weekly planner

Goal: from a household request, the engine produces up to three complete, priced, explainable
weekly plans, with pantry and leftovers counted once and only once.

Token budget: target 9% of weekly (S4.3 is the heaviest ticket of the build), stop at 11%.
Spec references: sections 8.1-8.5 (original pages 9-10).

## S4.1 Slots, servings, leftovers and demand (Sonnet)

Build `planner/slots.ts` and `planner/demand.ts`. Expand the request into eating slots (date x
selected meal types) and cooking slots. Household servings = adults + children x childFactor
(config, default 0.6, labelled an estimate). A per-slot serving override replaces the household
number; it never multiplies it. Leftovers (simple model): a cook slot can produce extra servings
eaten at later slots within recipe.fridgeDays, only if the household has a fridge; reheated slots
add no ingredient demand. Demand per ingredient = sum(qty x servings / baseServings) across cook
slots, kept as exact fractions until pack rounding.

Acceptance tests:
- AT-06: 2 adults + 1 child, dinner override 3 portions: quantities scale to 3 once.
- AT-07: only dinners selected: no breakfast or lunch slots, no their ingredients.
- AT-08: cook Mon and Thu, eat dinner all week: distinct cook and serve slots, batch yield covers
  every served portion.
- AT-17: two recipes need 250 g and 400 g rice: aggregated demand 650 g before pantry.
- AT-57: a leftover scheduled after its fridgeDays window is rejected.
- AT-58: no fridge: a plan that relies on refrigerated leftovers is infeasible, with a code.

```
/clear
/model sonnet
Ticket S4.1. Read the S4.1 section of docs/day-04.md. Read packages/core/src/types.ts and
recipes/schema.ts for types only. Work in packages/core/src/planner/slots.ts, demand.ts and tests.
Run only: npm test -w @sazra/core -- slots demand
Done when the six tests pass. Update docs/PROGRESS.md, commit, stop.
```

## S4.2 Pantry offset and reservations (Sonnet)

Build `planner/pantry.ts`. Pantry batch: ingredientId, qty (number or null), confirmed (bool),
expiresAt. Usable = confirmed, qty not null, not expired on the slot date. Offset per ingredient
= min(need, usable - reservedElsewhere). Reservations are keyed by plan revision so switching or
rolling back a plan recomputes them instead of subtracting twice.

Acceptance tests:
- AT-15: 300 g confirmed rice, plan needs 600 g: net demand 300 g, then pack rounding.
- AT-16: rice in pantry with unknown amount: no deduction, flag PANTRY_QUANTITY_UNCONFIRMED.
- AT-56: expired batch is never counted as usable.
- Eggs: 6 in the fridge, two dishes need 4 + 4: net 2, which buys one 10-egg pack.
- Recomputing reservations for revision 2 after revision 1 does not double-reserve.

```
/clear
/model sonnet
Ticket S4.2. Read the S4.2 section of docs/day-04.md. Work only in
packages/core/src/planner/pantry.ts and its test. Use demand.ts outputs as input types.
Run only: npm test -w @sazra/core -- pantry
Done when the five tests pass. Update docs/PROGRESS.md, commit, stop.
```

## S4.3 Plan search and the budget rule (Opus)

Build `planner/search.ts` and `planner/budget.ts`. Bounded beam search over eligible recipes per
cook slot (evaluateRecipe from Day 3 filters first). Score each complete week with a weighted
objective: checkout cash from priceBasket (whole packs, so shared packs reduce marginal cost),
active minutes, repeat penalty (same recipe twice in 4 days), pantry use. Three weight sets give
LOWEST_CHECKOUT_COST, LOWEST_COOKING_EFFORT and MORE_VARIETY. Deterministic: same input gives the
same output (stable sort, no Math.random). Hard caps: beam width and iteration limit in config;
on timeout return the best feasible plan found with a SEARCH_TIMEOUT warning.

Budget result (spec 8.5, adapted to manual prices): headroom = budget - total - contingency.
Because MVP-0 prices are manual observations, results are ESTIMATED_UNDER_BUDGET or
ESTIMATED_OVER_BUDGET, never "verified". If any mandatory line is unpriced: AFFORDABILITY_
UNDETERMINED with the known lower bound.

Acceptance tests:
- AT-50: walnut allergy + no oven + only recipes that need one of them: NO_SAFE_FEASIBLE_PLAN,
  constraints are never relaxed.
- AT-51: budget 20 GEL for a family of four for a week: BUDGET_NOT_FEASIBLE with the cheapest
  total found, no fake success.
- Same request run twice returns identical plans.
- LOWEST_CHECKOUT_COST total <= the other two options' totals.
- One unpriced mandatory SKU: AFFORDABILITY_UNDETERMINED and a lower bound, not a total.
- 21 slots x 30 recipes completes under 2 s in the test environment.

```
/clear
/model opus
Ticket S4.3. Read the S4.3 section of docs/day-04.md and "Core contracts" in
docs/architecture.md. Read the exported function signatures (not the bodies) of
suitability/evaluate.ts, pricing/basket.ts, planner/demand.ts and planner/pantry.ts.
Work only in planner/search.ts, planner/budget.ts and their tests. Plan in under 12 lines first.
Build test fixtures with 8 small recipes, not the real data.
Run only: npm test -w @sazra/core -- search budget
Done when the six tests pass. Update docs/PROGRESS.md, commit, stop.
```

## S4.4 Recipe batch 2: 10 international recipes (Sonnet)

```
/clear
/model sonnet
Ticket S4.4. Read the S3.1 section of docs/day-03.md for the schema and data/ingredients.csv for
ids. Write the 10 international recipes from the list in docs/day-02.md as
data/recipes/<slug>.json, status DRAFT, adapted to ingredients sold in Georgia (no parmesan or
fresh basil as mandatory). Max 8 steps each, Georgian and English. Add missing ingredients and
SKUs to the CSVs. Run: npm run validate:data. Update docs/PROGRESS.md, commit, stop.
```

Manual review afterwards (about 40 min): same as Day 3, then set PUBLISHED.

## Cut line

Drop leftovers from S4.1 (cook and eat on the same slot only) and the timing test from S4.3.
Recipe batch 2 drops to 5 recipes.

## End of day

/usage, log it. Run the full core suite once: `npm test -w @sazra/core`. If anything fails, note it
in PROGRESS.md; fix it as the first ticket tomorrow, not tonight.
