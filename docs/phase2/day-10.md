# Day 10: Ingredients and nutrition data

Goal: about 200 canonical ingredients that can describe real Georgian cooking, each with nutrition
values from USDA FoodData Central (or a product label), and a core module that computes per-serving
energy, protein, salt and vegetables for every recipe. After today, every existing recipe has numbers,
and the ones with unrealistic portions are listed.

Claude Code budget: target 7%, stop at 9%. API usage: under $0.02 (from the free monthly credit).
Read first: the "Nutrition" section of docs/phase2/architecture-ai.md.

## Before you start (manual, 15 min)

1. Open fdc.nal.usda.gov/download-datasets and download the CSV versions of "Foundation Foods" (latest)
   and "SR Legacy". Unzip both into C:\dev\sazra\data\usda\foundation\ and data\usda\sr_legacy\.
2. Add data/usda/ to .gitignore (the files are large and public; the repo only needs our extract).

## S10.1 Ingredient expansion (claude-sonnet-5-5, Medium)

Claude Code writes this data directly; it uses subscription tokens, not API credit.

Build: extend data/ingredients.csv and data/aliases.csv to about 200 canonical ingredients covering
fresh vegetables, fruit, herbs, beef, pork, lamb, poultry, fish, eggs, dairy (matsoni, sulguni,
Imeretian cheese, nadughi, tvorog, sour cream), grains, legumes (dry and canned as separate forms),
nuts, flours, oils, vinegars, spices and Georgian condiments (adjika, tkemali, khmeli-suneli,
utskho-suneli, Svanetian salt). Add three columns to every row, old and new: g_per_piece (for items
counted in pcs), g_per_ml (for items measured in ml) and nutrition_group (vegetable, fruit, legume,
starchy_root, grain, meat, fish, egg, dairy, nut_seed, fat, sugar, condiment, spice). Keep existing ids
unchanged. Aliases in ka, en, ru and Latin transliteration.

Done when: `npm run validate:data` passes (extend it: pcs items need g_per_piece, ml items need g_per_ml,
nutrition_group from the fixed list) and the count is between 180 and 220.

Run /clear, set claude-sonnet-5-5 with Medium effort, then paste:

```
Ticket S10.1. Read the S10.1 section of docs/phase2/day-10.md and the header row plus 5 example rows of
data/ingredients.csv and data/aliases.csv. Do not read other data files. Append new canonical
ingredients; never change or reuse an existing id. Add the three new columns to all rows. Use common
household weights for g_per_piece (one medium egg, onion, garlic clove, lemon) and standard densities for
g_per_ml. Extend scripts/validate-data.ts for the new columns.
Run: npm run validate:data. Report the ingredient count by nutrition_group in under 15 lines.
Update docs/PROGRESS.md, commit, stop.
```

Manual after this ticket (20 min): check Georgian names and the g_per_piece values you know, fix them in
a text editor, then `git add -A && git commit -m "review ingredients"`.

## S10.2 USDA nutrition table (claude-sonnet-5-5, Medium)

Build scripts/ai/match-nutrition.ts:
- Read data/usda/*/food.csv, food_nutrient.csv and nutrient.csv. Look up nutrient ids in nutrient.csv by
  name; do not hard-code them. Energy in kcal: use "Energy" (kcal) when present, otherwise "Energy
  (Atwater Specific Factors)", otherwise "Energy (Atwater General Factors)". Also protein, total fat,
  carbohydrate by difference, total dietary fiber, sodium.
- For each canonical ingredient, build up to 8 candidates by text match of its English name and form
  against food descriptions (Foundation Foods first, then SR Legacy).
- Spices and dried herbs (nutrition_group spice) get source negligible and no lookup.
- Send the rest in one batch to claude-haiku-5-5 with prompt P7 and the candidates.
- Accepted matches: copy the values per 100 g from the USDA files into data/nutrition.csv with source usda
  and the fdc_id. Rejected or null: write to data/review/nutrition-review.csv with the candidates.
- Add `npm run nutrition:match` with --limit and --dry-run flags.

Done when: a run with --limit 20 shows accepted and review counts, the values for 3 well-known foods
(raw chicken breast, dry white rice, whole milk) look right to you, and the cost is under $0.01.

Run /clear, set claude-sonnet-5-5 with Medium effort, then paste:

```
Ticket S10.2. Read the S10.2 section of docs/phase2/day-10.md, the "Nutrition" section of
docs/phase2/architecture-ai.md and prompt P7 in docs/phase2/ai-prompts.md. Use scripts/ai/lib/client.ts
and the _shared schemas; do not duplicate them. Read only the header rows of the USDA CSV files.
Values must be copied from USDA by code; the model only picks an fdcId.
Run: npm run nutrition:match -- --limit 20. Show me accepted/review counts, the rows for chicken breast,
rice and milk, and the cost. Update docs/PROGRESS.md, commit, stop.
```

Then run all ingredients yourself: `npm run nutrition:match`.

Manual (30 min): open data/review/nutrition-review.csv. For Georgian condiments and cheeses with no good
USDA match (adjika, tkemali, sulguni if not accepted), copy kcal, protein, fat, carbohydrate and salt per
100 g from the label of a product you have at home or see in a shop, into data/nutrition.csv with source
label. Salt on labels is in grams; write sodium_mg = salt × 400.

## S10.3 Nutrition in core and the first audit (claude-sonnet-5-5, High)

Build packages/core/src/nutrition/:
- compute.ts: computeRecipeNutrition(recipe, ingredients, nutrition) returns per-serving
  { kcal, proteinG, fatG, carbsG, fiberG, saltG, vegFruitG } or null, following the rules in the
  "Nutrition" section (unit conversion with g_per_piece and g_per_ml, edible_yield, optional ingredients
  excluded, negligible spices up to 5 g per serving, null when any other ingredient lacks a row).
  vegFruitG counts vegetable, fruit and legume groups, not starchy_root.
- bands.ts: slot bands and guides from the "Nutrition" table; slotFit(nutrition, slot) returns
  { inBand, kcalStatus, proteinWarn, saltWarn }.
- validateRecipe: for status PUBLISHED, nutrition must be non-null and inside the band of at least one
  declared meal slot; slots whose band it misses are reported as warnings.
- `npm run audit:nutrition`: prints a table for all recipes in data/recipes/ with kcal, protein and salt
  per serving and the slot-band result.

Tests (write first):
- T1 200 g raw chicken + 300 g rice for 2 servings gives the expected per-serving kcal within 1%.
- T2 an ingredient without a nutrition row makes the result null, never 0.
- T3 3 g of a negligible spice per serving does not make it null; 8 g does.
- T4 2 eggs (pcs) use g_per_piece; 30 ml oil uses g_per_ml.
- T5 an optional ingredient is excluded.
- T6 sodium 400 mg gives salt 1.0 g.
- T7 potatoes do not count toward vegFruitG; tomatoes do.
- T8 a 300 kcal dinner recipe fails the dinner band; the same recipe passes the breakfast band.

Run /clear, set claude-sonnet-5-5 with High effort, then paste:

```
Ticket S10.3. Read the S10.3 section of docs/phase2/day-10.md and the "Nutrition" section of
docs/phase2/architecture-ai.md. Read packages/core/src/units.ts, recipes/schema.ts and recipes/validate.ts.
Write T1–T8 first in packages/core/test/nutrition.test.ts. Reuse units.ts conversions; do not duplicate
them. Missing values are null, never 0.
Run only: npm test -w @sazra/core -- nutrition recipes, then npm run audit:nutrition.
Show me the audit table. Update docs/PROGRESS.md, commit, stop.
```

The audit shows which of the existing 30 recipes have portions that are too light or too heavy. Fix those
quantities by hand in the JSON (or note them for Day 13) before they are used again.

## Cut line

Skip SR Legacy and use only Foundation Foods if matching quality is good enough. Do not skip the
label values for Georgian cheeses and sauces; without them most Georgian recipes have no nutrition.

## End of day

/usage, log it, push.
