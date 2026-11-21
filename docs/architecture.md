# Architecture (MVP-0)

Source: Georgia Budget Meal Planner spec v2.0. This file is the condensed version for the 8-day build.
Read the full spec only for work after Day 8.

## Scope decision

MVP-0 is an internal test build for friends and family in Tbilisi, not a public launch.

In scope: one city (Tbilisi), one retailer branch, one channel (IN_STORE), manually observed prices,
30 reviewed recipes, one local household (no accounts), deterministic planner with 3 options,
whole-pack basket pricing, allergy/equipment/time gates, pantry offset, simple leftovers,
grocery list and offline shopping mode, planned/current/paid amounts, CSV price import with
validation, Georgian and English UI.

Deferred (spec P0 items moved later): accounts, sync and household sharing (screen 25), store
comparison and multi-store (24), delivery/aggregator channels and fees, promotions and loyalty
(prices treated as non-promo), notifications, receipts and OCR, the full admin web console (31,
replaced by Supabase table editor + CSV import), guided cooking timers (22, steps view only),
nutrition (10), recipe import (28), mixed-integer optimizer (replaced by bounded candidate search,
which spec 8.3 allows), server-side optimizer and RBAC, analytics. Recipe target 30, not 120.

## Stack and why

- Expo + TypeScript: one language across app, engine and scripts, so each session loads less
  context and Claude switches less. Builds an Android APK through EAS. Spec 13.1 suggests Kotlin;
  it is a suggestion, and for an 8-day part-time build one language is the bigger saving.
- packages/core: all domain logic is pure functions. Easy to test, runs on device, can move to a
  server later without rewrite (spec 13.1 wants contracts that survive a provider change).
- Supabase: Postgres for the catalog with a ready-made table editor that acts as the admin console.
- Planning runs on device in MVP-0. Plans are stored locally. This deviates from the spec's
  server-side optimizer and is acceptable only because there are no accounts and no shared data.

## Folder layout

```
apps/mobile/
  app/(onboarding)/...   app/(tabs)/week|shopping|recipes|pantry|profile
  src/features/<feature>/   src/store/   src/i18n/ka.json en.json   src/ui/
packages/core/src/
  money.ts units.ts text.ts types.ts
  pricing/packs.ts pricing/basket.ts pricing/status.ts
  recipes/schema.ts recipes/validate.ts
  suitability/evaluate.ts suitability/codes.ts
  planner/slots.ts planner/demand.ts planner/pantry.ts planner/search.ts planner/budget.ts planner/swap.ts
  shopping/session.ts shopping/totals.ts
packages/core/test/   (one test file per module, fixtures in test/fixtures)
supabase/migrations/  supabase/seed.sql
data/ingredients.csv data/skus.csv data/prices/*.csv data/recipes/*.json
scripts/import-prices.ts scripts/validate-data.ts
docs/
```

## Data model (MVP subset of spec section 11)

| Table | Key fields | Rules |
|---|---|---|
| city | id, country_code='GE', name_ka, name_en, active | GE only |
| retailer | id, brand_name_ka, brand_name_en, aliases[], disclaimer | referential names only |
| store_branch | id, retailer_id, city_id, label, active, modes[] | branch is not the chain |
| ingredient | id, title_ka, title_en, category, base_unit (g, ml, pcs), form, edible_yield, allergens[] | separate forms (dry vs cooked rice) |
| ingredient_alias | ingredient_id, locale, alias, normalized | unique normalized per locale |
| sku | id, ingredient_id, brand, name, net_amount, unit, sold_by ('pack' or 'weight'), sale_increment, allergens[], allergen_status ('known' or 'unknown'), active | pack changes create a new sku row |
| offer | id, sku_id, branch_id, channel, price_tetri (int, >0), source ('manual_observation'), observed_at, valid_until, state ('ACTIVE','QUARANTINED','SUPERSEDED') | history kept, never overwritten |
| recipe | id, slug, revision, status ('DRAFT','PUBLISHED'), json payload | published revisions immutable |

Local (device) entities: household profile, constraint revision, plan, plan_revision, meal_slot,
basket snapshot (planned), current basket, shopping events, pantry batches, reservations.

## Core contracts

- `priceBasket(demands, catalog, branchId, now, policy)` returns lines
  `{ingredientId, skuId|null, packCount, unitPriceTetri|null, lineTetri|null, status}` and
  `{knownSubtotalTetri, completeTotalTetri|null, coverage: {pricedLines, requiredLines}}`.
- `evaluateRecipe(recipe, household, slot, context, pantry, budget)` returns
  `{eligible, hardFailures[], warnings[], softScore, explanationCodes[]}` (spec 7).
- `generatePlans(request)` returns up to 3 options: LOWEST_CHECKOUT_COST, LOWEST_COOKING_EFFORT,
  MORE_VARIETY, each with slots, demands, basket and budget result (spec 8.1, 8.5).
- Price status from age (configurable): under 24 h RECENT_OBSERVATION, 24-72 h ESTIMATED with
  warning, over 72 h STALE and excluded from verified totals, no price UNKNOWN. MVP-0 never shows
  CURRENT_VERIFIED because manual observation is not an authorized feed.

## Price data in MVP-0

Prices are observed by hand at one branch and typed into data/prices/YYYY-MM-DD.csv:
`sku_id,price_gel,observed_at`. The import script converts to tetri, validates, quarantines
anomalies and inserts offers. Do not scrape retailer websites or apps (spec 4).
