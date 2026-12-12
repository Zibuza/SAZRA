# AI and nutrition architecture (Phase 2)

Goal: make Sazra useful with realistic prices, a few hundred cookable recipes and honest nutrition
numbers, without paid data feeds or new subscriptions, while the deterministic engine stays the only
part that decides safety, money and portions.

## Principles

1. The AI fills the database. The engine decides. Plans never call a model, so plan generation stays
   instant, free and reproducible.
2. Every model output passes zod validation before it is stored. One retry with the errors, then quarantine.
3. AI prices are labelled estimates. They never become "verified" and never replace a real observation.
4. Nutrition numbers come from USDA FoodData Central or a product label, never from a model.
   Missing nutrition is null, never 0.
5. The key lives in Supabase secrets and in local .env as SAZRA_ANTHROPIC_KEY. Never ANTHROPIC_API_KEY.
6. Batch API for all offline work. Every prompt stays under 100,000 tokens.
7. Every call is logged with tokens and cost. No user text in logs.
8. One switch turns all AI off. The app keeps working with stored data.

## Components

| Job | Where | Model | Mode | When it runs |
|---|---|---|---|---|
| Nutrition matcher | scripts/ai/match-nutrition.ts | claude-haiku-5-5 | Batch | Once per new ingredient |
| Product mapper | scripts/ai/map-products.ts | claude-haiku-5-5 | Batch | Rows the rule-based mapper cannot place |
| Price book | scripts/ai/price-book.ts | claude-haiku-5-5 | Batch | Monthly baseline |
| Recipe factory | scripts/ai/recipes.ts | claude-sonnet-5-5 | Batch | In batches until the catalog is full |
| Search fallback | supabase/functions/ai-gateway, route "search" | claude-haiku-5-5 | Interactive | Only when the offline parser cannot read a query |
| Price report | supabase/functions/ai-gateway, route "report" | none | Interactive | When a shopper shares a paid price |
| Price anchors (optional, off) | scripts/ai/price-anchor.ts | claude-haiku-5-5 + web search | Sync | Only if calibration shows a need |

Deferred until after the test phase: in-app dish requests (needs moderation and review capacity).

Shared pure code (cost calculation, budget check, zod schemas, retry message builder) lives in
supabase/functions/_shared/ and imports zod as a bare "zod". supabase/functions/deno.json maps
"zod" to "npm:zod@3" so the same files run in Deno (Edge Functions) and Node (scripts, vitest).

## Nutrition

Source: USDA FoodData Central, Foundation Foods and SR Legacy CSV downloads. The data is public domain
(CC0); no permission is needed, and the About screen credits "USDA FoodData Central".

Data: data/nutrition.csv, one row per canonical ingredient, per 100 g edible portion:
ingredient_id, fdc_id, kcal, protein_g, fat_g, carbs_g, fiber_g, sodium_mg, source (usda | label |
negligible), approximate (true when a Georgian food is mapped to its nearest equivalent), note.
ingredients.csv gains g_per_piece (eggs, onions, garlic cloves, lemons), g_per_ml (oils, milk, matsoni)
and nutrition_group (vegetable, fruit, legume, starchy_root, grain, meat, fish, egg, dairy, nut_seed,
fat, sugar, condiment, spice).

Computation (packages/core/src/nutrition/): per serving = sum over non-optional ingredients of
quantity converted to grams × edible_yield × value per 100 g / 100, divided by baseServings. Salt =
sodium × 2.5. Dried spices and herbs marked negligible count as 0 only up to 5 g per serving; above
that, or for any ingredient without a row, the recipe's nutrition is null. Cooking losses are ignored,
so values are approximate and shown with "≈".

Reference values (general adult guide, not a personal target): 2,000 kcal and 50 g protein per day
(EU reference intakes), salt under 5 g per day and at least 400 g of vegetables and fruit per day
(WHO; potatoes and other starchy roots do not count). Meal shares of the day: breakfast 25%, lunch 35%,
dinner 30%.

| Meal slot | Standalone meal band per adult serving | Protein guide | Salt guide |
|---|---|---|---|
| Breakfast | 250–750 kcal | ≥ 8 g | ≤ 2 g |
| Lunch | 400–950 kcal | ≥ 15 g | ≤ 2 g |
| Dinner | 400–950 kcal | ≥ 15 g | ≤ 2 g |

Rules: a recipe is eligible for a slot only if its per-serving energy is inside that slot's band (hard
rule in the planner). A recipe outside every declared slot's band cannot be published. Protein and salt
are warnings in review and soft scores in the planner. Child portions keep the existing 0.6 quantity
factor; the app never shows or sets nutrition targets for children, and makes no medical claims.

Planner (soft scoring, per adult per eating day, over the selected meals): energy between 80% and 125%
of the selected meals' share of 2,000 kcal, protein at least 70% of its share of 50 g, vegetables and
fruit toward their share of 400 g, salt under its share of 5 g. Nutrition weight is lighter on the
Cheapest option and full on More Variety. Days the catalog cannot bring into range get a LOW_ENERGY_DAY
or HIGH_SALT_DAY note instead of failing.

## Price source hierarchy

For each SKU at each chain, the first available source wins:

| Rank | Source | Rule | Status shown | Label |
|---|---|---|---|---|
| 1 | user_report | Median of 2 or more reports from different devices in the last 14 days | RECENT_OBSERVATION | From shoppers |
| 2 | retailer_file | Price from an imported retailer file, within its freshness window | RECENT_OBSERVATION, then ESTIMATED by age | Store price list |
| 3 | ai_anchor | Price seen on a web page by the optional anchor job, with URL, under 35 days old | ESTIMATED | Checked online, date |
| 4 | ai_estimate | Model baseline with low and high range | ESTIMATED | AI estimate |
| 5 | none | Nothing available | UNKNOWN, price null | Price unknown |

The model has no live shelf data, so its estimate is a starting point, refreshed at most monthly.
Totals that include estimated lines show a range ("≈ 140–175 ₾"), never a falsely precise number.

## Data model additions (migrations 0002_ai.sql and 0003_nutrition.sql)

| Table | Key fields | Notes |
|---|---|---|
| offer (alter) | source, source_url, confidence, price_low_tetri, price_high_tetri | source: retailer_file, user_report, ai_anchor, ai_estimate, manual_observation |
| retailer (rows) | Nikora, Carrefour, Ori Nabiji, SPAR, plus the chain of the retailer file | Chain level for estimates |
| nutrition | ingredient_id, fdc_id, kcal, protein_g, fat_g, carbs_g, fiber_g, sodium_mg, source, approximate | Public read |
| ai_call_log | fn, model, input_tokens, output_tokens, cost_micro_usd, status, device_hash, created_at | No prompt or user text |
| ai_config | key, value | ai_enabled, monthly_budget_micro_usd (default 10,000,000 = $10), per_device_hourly_limit |
| price_report | sku_id, retailer_id, paid_tetri, pack_count, reported_at, device_hash | Opt-in, anonymous |
| product_map_review | raw_product_id, suggestion_json, confidence, status | Low-confidence mappings wait here |

RLS: the app reads catalog tables with the anon key. All writes go through the Edge Function or scripts
with the service role. Nothing under apps/ holds the service role key or the Anthropic key.

## Cost model

| Item | Cash cost |
|---|---|
| Claude API | $0. The Max plan includes $100 of API credit a month. Phase 2 uses a few dollars. |
| Supabase | $0 on the Free plan |
| USDA FoodData Central | $0, public domain |
| Android APK | $0 with the EAS Free plan's monthly builds, or a local build |
| Google Play listing | Only at public release (one-time developer fee), not in Phase 2 |

Estimated API usage, all inside the monthly credit (rates: Haiku 5.5 $0.10 / $0.50 per million
input / output tokens, half in batch; Sonnet 5.5 $2 / $10, half in batch; web search $10 per 1,000):

| Job | Volume | Approx. usage |
|---|---|---|
| Nutrition matching, 200 ingredients | 1 batch | under $0.02 once |
| Map the products the rules cannot place | 1 batch | under $0.05 once |
| Price book, 200 SKUs × 5 chains | 1 batch | about $0.03 per month |
| Recipe factory, 150 recipes with retries | 1–2 batches | about $3–4 once |
| Search fallback | per query that needs it | about $0.0003 |
| Plan generation | per plan | $0 (no model call) |

Free-tier limits to know: monthly API credit expires each billing cycle with no rollover; with no card on
the Console account, API calls simply stop when the credit is used, so there is no surprise bill. A
Supabase Free project pauses after a week of low activity; it keeps its data and resumes from the
dashboard, and the app falls back to its cached catalog meanwhile. EAS Free builds have a monthly quota;
when it is used, wait for the reset or build locally.

## Privacy

Only search text that the offline parser cannot read goes to Anthropic's API. The household profile
(members, allergies, budget, pantry) is never sent; the engine applies those rules after the model
returns. Query text is not stored, only a hash. The search screen and the About screen say so.

## Retailer file

Before importing any retailer's price file into an app other people use, confirm you are allowed to use
and display those prices. If the file came from a business contact or an internal system, get that in
writing.
