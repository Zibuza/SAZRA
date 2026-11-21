# Day 2: Ingredients, packs and basket pricing

Goal: the seed catalog exists as data, Georgian search works, and the engine prices a basket in
whole packs with honest statuses (null for missing, never zero).

Token budget: target 8% of weekly, stop at 10%.
Spec references: sections 1.1, 2 (localization), 4.4, 4.6, 5, 10 (original pages 2, 5-6, 15-16, 22).

## The 30 MVP-0 recipes (fixed list, used from Day 2 to Day 5)

Georgian (12): lobio, ajapsandali, spinach pkhali, eggplant with walnuts, chakhokhbili, ojakhuri,
mushroom chashushuli, chikhirtma, beef kharcho, mchadi, Imeretian khachapuri (pan method),
tomato and cucumber salad.
International (10): spaghetti bolognese, pasta with tomato and tuna, minestrone, shakshuka,
lentil soup, chickpea curry, egg fried rice, chicken and vegetable stir-fry, chili con carne,
chicken with roasted potatoes.
Breakfast and budget (8): egg and sulguni scramble, matsoni with fruit and oats, buckwheat with
mushrooms, potato and egg skillet, oatmeal with apples, pancakes, tomato and white-bean soup,
pasta with lentils.

## S2.1 Seed catalog data (Sonnet)

Build: `data/ingredients.csv` (id, title_ka, title_en, category, base_unit, form, edible_yield,
allergens), `data/aliases.csv` (ingredient_id, locale, alias) with ka, en, ru and common Latin
transliterations, `data/skus.csv` (id, ingredient_id, name_en, net_amount, unit, sold_by,
sale_increment, allergens, allergen_status) with typical Georgian supermarket pack sizes, and
`data/prices/template.csv` (sku_id, price_gel, observed_at) with every sku_id and empty prices.
Cover every ingredient of the 30 recipes, about 70 ingredients and 90 SKUs. Separate forms where
the spec requires it (dry vs cooked rice, coriander leaves vs seeds, matsoni vs yogurt, sulguni vs
imeretian cheese). Mark every pack size as a guess to verify in store.

Done when: `npm run validate:data` (create a minimal version: unique ids, every sku points to an
ingredient, allergens from a fixed list) passes.

```
/clear
/model sonnet
Ticket S2.1. Read the "30 MVP-0 recipes" and S2.1 sections of docs/day-02.md and the Data model
section of docs/architecture.md. Create the four CSV files and scripts/validate-data.ts.
Keep CSV compact: no comments, no quoting unless needed. Allergen list: gluten, dairy, egg, walnut,
hazelnut, peanut, sesame, soy, fish, shellfish, celery, mustard.
Run: npm run validate:data. Update docs/PROGRESS.md, commit, stop.
```

After this ticket (manual, 20 min): open the CSVs and fix Georgian spellings and any pack size you
know is wrong. You are the reviewer here; it is cheaper than asking Claude to recheck.

## S2.2 Georgian search and aliases (Sonnet)

Build `packages/core/src/text.ts`: normalize (NFC, lowercase, trim, collapse spaces, strip
punctuation), georgianToLatin using the Georgian national romanization, and `searchIngredients
(query, aliases)` that matches across ka, en, ru and the generated Latin form, ranking exact >
prefix > contains.

Acceptance tests:
- AT-55: "ლობიო", "lobio", "Lobio " and "лобио" (if aliased) return the same ingredient.
- Retailer aliases "2 Nabiji", "Ori Nabiji" and "ორი ნაბიჯი" normalize to one retailer.
- Coriander leaves and coriander seed stay two different results.

```
/clear
/model sonnet
Ticket S2.2. Read the S2.2 section of docs/day-02.md. Work only in packages/core/src/text.ts and
its test. Use 10 aliases from data/aliases.csv as fixtures, do not load the whole file in tests.
Run only: npm test -w @sazra/core -- text
Done when the listed tests pass. Update docs/PROGRESS.md, commit, stop.
```

## S2.3 Pack optimizer (Sonnet)

Build `packages/core/src/pricing/packs.ts`: given needed quantity in base units and the priced
SKU options for one ingredient at one branch, return integer pack counts with the lowest total
cash cost that covers the need (search combinations of up to 2 pack sizes, bounded), tie-break
on less leftover. For sold_by = weight: round up to sale_increment and return
{expectedTetri, minTetri, maxTetri} using a configurable weight tolerance (default 10%).

Acceptance tests:
- AT-18: need 700 g rice, 500 g packs at 4.20 GEL: 2 packs, 840 tetri.
- AT-19: need 3 eggs, only a 10-egg pack: cost the full 10-pack.
- AT-20: pack shrinks from 1 kg to 900 g (new sku): need 1000 g, buys 2 x 900 g, no 1 kg assumed.
- Mixed sizes: need 1100 g, 400 g packs at 3.00 GEL and 1 kg packs at 6.50 GEL. Options are
  3 x 400 g (900), 1 kg + 400 g (950), 2 x 1 kg (1300): picks 3 x 400 g at 900 tetri.
- Need 900 g with the same packs: 1 kg (650) beats 3 x 400 g (900), so it picks the 1 kg pack.
- AT-21: loose tomatoes at 3.50 GEL/kg, need 800 g, increment 50 g: expected 280, range shown.
- No priced option: returns null price and status UNKNOWN, never 0.

```
/clear
/model sonnet
Ticket S2.3. Read the S2.3 section of docs/day-02.md. Work only in
packages/core/src/pricing/packs.ts and its test. Write the six tests first.
Run only: npm test -w @sazra/core -- packs
Done when they pass. Update docs/PROGRESS.md, commit, stop.
```

## S2.4 Basket pricing and price status (Sonnet)

Build `pricing/status.ts` (age-based status from docs/architecture.md, policy injectable, `now`
passed in, never read the clock inside core) and `pricing/basket.ts` (`priceBasket` contract from
docs/architecture.md, plus `diffBaskets(planned, current)` returning per-line deltas). Offers are
filtered by branch id before anything else. Items can carry includeInFoodBudget.

Acceptance tests:
- AT-03 and AT-26: branch A basket never uses branch B's offer, even for the same SKU.
- AT-22: one mandatory line has no price: completeTotalTetri is null, knownSubtotalTetri is
  the sum of the rest, coverage is 17/18.
- AT-23: price observed 5 days ago is STALE and excluded from any verified total.
- AT-25: rice 410 -> 475 tetri, one pack: line delta +65, planned basket object unchanged.
- AT-64 (core part): a null line is never coerced to 0 in any sum.
- AT-67: a non-food item with includeInFoodBudget = false is excluded from the food total and
  included in the full shopping total.

```
/clear
/model sonnet
Ticket S2.4. Read the S2.4 section of docs/day-02.md and the "Core contracts" section of
docs/architecture.md. Work only in packages/core/src/pricing/ and its tests. Reuse packs.ts,
do not modify it unless a test proves a bug.
Run only: npm test -w @sazra/core -- basket status
Done when the listed tests pass. Update docs/PROGRESS.md, commit, stop.
```

## Cut line (apply if Day 1 calibration said so)

Drop the weight range in S2.3 (use expected weight only) and limit S2.1 to the 12 Georgian
recipes. Add the rest of the catalog on Day 4.

## End of day

- /usage, log it. Manual task: print or open data/prices/template.csv on your phone. Collect
  prices at your branch any time before Day 6 (about 60-90 min in the store, photos of shelf
  tags help). Write observed_at as the date and time you saw the tag.
