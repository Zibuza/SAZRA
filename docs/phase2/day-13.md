# Day 13: The recipe factory with nutrition gates

Goal: a curated list of about 150 dishes drafted by Claude Sonnet 5.5 through the Batch API in Sazra's
exact schema, with portions that pass the nutrition bands automatically, and a review sheet that makes
human approval fast. Nothing reaches users until a person publishes it.

Claude Code budget: target 6%, stop at 8%. API usage: about $3–4 (free monthly credit).

## S13.1 Dish list and generator (claude-sonnet-5-5, Medium)

Build:
- data/dish-list.csv: about 150 rows (slug, title_ka, title_en, cuisine, mealSlots, noCook, protein).
  Roughly 60 Georgian home dishes, 60 recognisable international dishes adapted to Georgian shops, 30
  breakfasts and quick meals. Start from the seed dishes in the original spec (sections 6.1 and 6.2) and
  skip slugs that already exist in data/recipes/. Light Georgian vegetable dishes (ajapsandali, pkhali,
  badrijani) are written as full meals with their usual accompaniment (bread, mchadi, potatoes), as P4
  instructs; plain side salads get no meal slot until side pairing exists.
- scripts/ai/recipes.ts: one batch request per dish to claude-sonnet-5-5 with prompt P4. The ingredient
  list (id | ka | en | unit | form | nutrition_group) is the cached system block. For each result:
  fill declaredAllergens from ingredients, set status DRAFT, source "ai-draft", license "original", run
  validateRecipe and computeRecipeNutrition, then check slotFit for every declared slot.
- One retry round in a second batch for recipes that fail schema validation or miss every declared slot
  band, using the validator errors or the nutrition retry message under P4. Second failures go to
  data/ai-runs/<runId>/failed/ with the reason.
- Output: data/recipes/ai/<slug>.json with a sibling <slug>.nutrition.json (per-serving values and slot
  results) for the review sheet. Recipes with missingIngredients are kept and flagged.
- Flags: --only <slugs>, --limit N, --dry-run (prints request count and estimated usage).

Run /clear, set claude-sonnet-5-5 with Medium effort, then paste:

```
Ticket S13.1. Read the S13.1 section of docs/phase2/day-13.md and prompt P4 in docs/phase2/ai-prompts.md.
Read the exports of packages/core/src/recipes/schema.ts, validate.ts and nutrition/. Use
scripts/ai/lib/client.ts and the _shared schemas; do not duplicate them. Create data/dish-list.csv first
and show me the category counts before generating anything.
Then run: npm run ai:recipes -- --limit 10. Show me pass/fail counts, the kcal and protein per serving
for each of the 10, flagged recipes and the cost. Update docs/PROGRESS.md, commit, stop.
```

Manual: open 3 of the 10 pilot recipes. If quantities, steps and Georgian read well and the kcal numbers
look like real meals, run the rest yourself: `npm run ai:recipes`. If something is consistently off (for
example portions too small, too much oil, stiff Georgian), tell me what and we adjust P4 first.

## S13.2 Review sheet and publish command (claude-sonnet-5-5, Medium)

Build:
- `npm run review:recipes`: builds review/recipes.html from all DRAFT recipes (AI drafts and the existing
  30 if they still have issues), one card each: title, servings, ingredients with per-serving quantities,
  steps in ka and en, computed allergens, equipment, fridgeDays, and a nutrition strip per serving
  (≈ kcal, protein, salt, vegetables) with the slot band results. Automatic flags: outside a declared
  slot band, protein under the slot guide, salt over 2 g per serving, meat, poultry, fish or egg recipes
  without a doneness cue in the steps, totalMin under activeMin, missingIngredients present, nutrition
  null.
- `npm run publish:recipes -- --slugs a,b,c --by "<your name>"`: sets PUBLISHED, reviewedBy and
  reviewedAt, removes meal slots whose band the recipe misses, moves files to data/recipes/, re-runs
  validate:data and syncs to Supabase. Refuses recipes with null nutrition or no valid slot. Refuses other
  flags unless --force is given.

Run /clear, set claude-sonnet-5-5 with Medium effort, then paste:

```
Ticket S13.2. Read the S13.2 section of docs/phase2/day-13.md. Reuse validateRecipe, the nutrition
module and scripts/sync-catalog.ts. Work only in scripts/ and package.json. The HTML must be a single
static file with inline CSS, readable on a phone, Georgian first.
Run: npm run review:recipes and tell me how many recipes have each flag type.
Update docs/PROGRESS.md, commit, stop.
```

## Review (manual, the real bottleneck)

About 3 minutes per recipe with the sheet. Check portions (does it look like a meal for one adult?),
doneness steps and Georgian wording. You take the Georgian dishes; friends who cook take international
and breakfast ones. Publish in batches of 20.

## Cut line

Publish 60 recipes first (at least 20 per meal slot) and keep reviewing in the background. The planner
needs variety per slot more than a large total.

## End of day

/usage, log it, push.
