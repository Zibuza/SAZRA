# Day 3: Recipe schema and the suitability engine

Goal: recipes are validated data with a DRAFT/PUBLISHED gate, and a deterministic engine explains
why each recipe does or does not qualify for a household.

Token budget: target 8% of weekly, stop at 10%. S3.2 runs on Opus because it is safety-critical.
Spec references: sections 6.3, 7, 12.3 (original pages 6-9, 22).

## S3.1 Recipe schema and validator (Sonnet)

Build `packages/core/src/recipes/schema.ts` (zod) and `recipes/validate.ts`. A recipe file in
data/recipes/<slug>.json has: id, slug, revision, status (DRAFT or PUBLISHED), title_ka, title_en,
cuisine, dishType, mealSlots[], baseServings, activeMin, totalMin, equipment.required[],
ingredients[] {ingredientId, qty, unit, state, optional, component: main|sauce|garnish,
substituteGroup?}, steps[] {n, text_ka, text_en, ingredientRefs[]}, declaredAllergens[],
dietTags[], fridgeDays, reheat, source, license, reviewedBy, reviewedAt.

Validation rules: every ingredientId exists in data/ingredients.csv; quantities > 0; units
convertible; declaredAllergens must equal the union of all ingredient allergens including sauce
and garnish components (mismatch is an error); a PUBLISHED recipe needs reviewedBy, reviewedAt,
license and at least one step; anything failing stays DRAFT and is never used by the planner.

Acceptance tests:
- Recipe with walnut only in the garnish but no walnut in declaredAllergens fails validation.
- Recipe marked PUBLISHED without reviewedBy is rejected.
- Unknown ingredientId is rejected with the id in the error message.

```
/clear
/model sonnet
Ticket S3.1. Read the S3.1 section of docs/day-03.md. Work only in packages/core/src/recipes/
and its tests, and extend scripts/validate-data.ts to validate data/recipes/*.json.
Use two small inline fixture recipes in the tests.
Run only: npm test -w @sazra/core -- recipes
Done when the listed tests pass. Update docs/PROGRESS.md, commit, stop.
```

## S3.2 Suitability engine (Opus)

Build `packages/core/src/suitability/evaluate.ts` and `codes.ts` implementing
`evaluateRecipe` from docs/architecture.md, gates in this order (spec 7):
1. Content: status PUBLISHED, schema valid.
2. Hard food rules: household allergens vs every ingredient (all components) and vs the candidate
   SKU allergens; in strict mode an SKU with allergen_status unknown blocks; hard exclusions by
   ingredient id; diet (vegetarian, vegan, pescatarian) from ingredient categories.
3. Household: servings > 0.
4. Equipment: every required item present.
5. Time: totalMin within the household hard cap, if one is set.
6. Retail: each mandatory ingredient has at least one SKU at the branch; otherwise warning
   PRICE_UNKNOWN_REQUIRED_SKU (hard failure only in strict-verified budget mode).
7. Soft score 0-1: cuisine preference match, soft dislikes penalty, active minutes, uses
   confirmed pantry items. Affordability is evaluated later by the planner.
Return stable explanation codes (EXCLUDED_ALLERGEN_<X>, MISSING_APPLIANCE_<X>,
COOKING_TIME_TOO_LONG, EXCLUDED_INGREDIENT_<id>, DIET_CONFLICT_<diet>, USES_PANTRY_<id>,
SOFT_DISLIKE_<id>). Georgian and English labels for codes go in apps/mobile i18n later, not here.

Acceptance tests:
- AT-09: no oven, recipe needs oven only: rejected with MISSING_APPLIANCE_OVEN.
- AT-11: walnut allergy, pkhali with walnuts in the paste component: excluded.
- AT-12: SKU with unknown sesame status in strict mode: not designated safe.
- AT-13: soft dislike of tomato: lower soft score, still eligible.
- AT-14: hard exclusion of coriander leaves rejects a recipe with coriander garnish; a recipe with
  coriander seed only is evaluated separately and passes.
- AT-36: a cheaper substitute containing the household allergen is never offered.
- Vegetarian household rejects chakhokhbili with DIET_CONFLICT_VEGETARIAN.

```
/clear
/model opus
Ticket S3.2. Read the S3.2 section of docs/day-03.md and "Core contracts" in docs/architecture.md.
Read packages/core/src/types.ts and recipes/schema.ts for types. Work only in
packages/core/src/suitability/ and its tests. Plan in under 10 lines, then write all seven tests
first, then the code. This module is safety-critical: no default that makes an unknown safe.
Run only: npm test -w @sazra/core -- suitability
Done when the tests pass. Update docs/PROGRESS.md, commit, stop.
```

## S3.3 Recipe batch 1: 12 Georgian recipes (Sonnet)

Claude drafts the 12 Georgian recipes from the Day 2 list as data/recipes/*.json, status DRAFT,
reviewedBy empty, source "MVP-0 draft", license "original". Home-style versions, 4 servings,
realistic Georgian quantities, the pan method for khachapuri, walnut paste as a sauce component
where the dish uses it.

```
/clear
/model sonnet
Ticket S3.3. Read the S3.1 section of docs/day-03.md for the schema and data/ingredients.csv for
ids. Do not read other files. Write the 12 Georgian recipes from the list in docs/day-02.md as
data/recipes/<slug>.json, status DRAFT. Steps short and practical, max 8 steps each, Georgian and
English. If an ingredient is missing from ingredients.csv, add it there and to skus.csv.
Run: npm run validate:data. Fix only validation errors. Update docs/PROGRESS.md, commit, stop.
```

Manual review (about 45 min, no tokens): read each recipe, check quantities, cooking steps and
meat doneness guidance yourself, then set status PUBLISHED, reviewedBy to your name, reviewedAt to
today. The spec requires human review for food-safety steps; this is that review.

## Cut line

S3.3 drops to 6 recipes (lobio, ajapsandali, chakhokhbili, ojakhuri, chikhirtma, tomato and
cucumber salad). The rest move to Day 5.

## End of day

/usage, log it. Price collection continues (target: done by end of Day 5).
