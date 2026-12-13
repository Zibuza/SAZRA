# Progress log

Claude appends max 5 lines per ticket. You add the /usage weekly % before and after each ticket.

| Ticket | Date | Weekly % before | Weekly % after | Cost | Notes |
|---|---|---|---|---|---|
| start | | | | | |

## Ticket notes

<!-- Claude appends below: ticket id, files changed, tests passing, open issues -->
S1.2 | files: packages/core/src/money.ts, packages/core/src/units.ts, packages/core/test/money.test.ts, packages/core/test/units.test.ts
Tests: 36 passing (money 27, units 9). Typecheck clean. No open issues.
S1.3 | files: packages/core/src/types.ts, supabase/migrations/0001_catalog.sql, supabase/seed.sql
Typecheck clean. Seed: Tbilisi / Nikora / Vazha-Pshavela branch. Apply migration+seed in Supabase SQL editor manually.
S2.1 | files: data/ingredients.csv (67), data/aliases.csv (225), data/skus.csv (90), data/prices/template.csv (90), scripts/validate-data.ts
Tests: npm run validate:data passes. Pack sizes are guesses — verify in store before Day 6. Georgian spellings need manual review.
S2.2 | files: packages/core/src/text.ts, packages/core/src/text.test.ts
Tests: 19 passing (normalize, georgianToLatin, searchIngredients). AT-55 passes for ka/en/ru/padded queries. No open issues.
S2.3 | files: packages/core/src/pricing/packs.ts, packages/core/src/pricing/packs.test.ts
Tests: 7 passing (AT-18, AT-19, AT-20, mixed-1100g, mixed-900g, AT-21, UNKNOWN). No open issues.
S2.4 | files: packages/core/src/pricing/status.ts, pricing/basket.ts, pricing/status.test.ts, pricing/basket.test.ts; packs.test.ts type fixes
Tests: 12 passing (AT-03, AT-26, AT-22, AT-23, AT-25, AT-64, AT-67, 6 status). Typecheck clean.
S3.1 | files: packages/core/src/recipes/schema.ts, recipes/validate.ts, recipes/recipes.test.ts, scripts/validate-data.ts
Tests: 10 passing. Acceptance tests: walnut-garnish allergen mismatch, PUBLISHED without reviewedBy, unknown ingredientId. validate-data.ts extended for data/recipes/*.json. No open issues.
S3.2 | files: packages/core/src/suitability/evaluate.ts, suitability/codes.ts, suitability/suitability.test.ts
Tests: 7 passing (AT-09, AT-11, AT-12, AT-13, AT-14, AT-36, vegetarian DIET_CONFLICT). Typecheck clean. Gates in spec order; unknown SKU allergen status never designated safe. No open issues.
S3.3 | files: data/recipes/{lobio,ajapsandali,spinach-pkhali,eggplant-with-walnuts,chakhokhbili,ojakhuri,mushroom-chashushuli,chikhirtma,beef-kharcho,mchadi,imeretian-khachapuri,tomato-and-cucumber-salad}.json, data/ingredients.csv (+ing_068 black pepper), data/skus.csv (+sku_091), data/prices/template.csv (+sku_091)
validate:data passes (68 ingredients, 91 skus, 12 recipes). All DRAFT, reviewedBy empty. Open: reheat schema uses bool not method string — worth revisiting when reheat instructions are added.
S4.1 | files: packages/core/src/planner/slots.ts, planner/demand.ts, planner/slots.test.ts, planner/demand.test.ts
Tests: 6 passing (AT-06, AT-07, AT-08, AT-17, AT-57, AT-58). Typecheck clean. Leftover model: cook slots only produce demand; reheated slots add none. No open issues.
S4.2 | files: packages/core/src/planner/pantry.ts, planner/pantry.test.ts
Tests: 5 passing (AT-15, AT-16, AT-56, eggs 6-pantry-net-2, revision-no-double-reserve). Reservations keyed by revisionId; expired and unconfirmed batches skipped. No open issues.
S4.3 | files: packages/core/src/planner/search.ts, planner/budget.ts, test/search.test.ts, test/budget.test.ts
Tests: 10 passing (AT-50, AT-51, determinism, cost-ordering, unpriced-AFFORDABILITY_UNDETERMINED, 3-options, 4 budget). Beam search with 3 weight profiles; budget evaluator returns ESTIMATED_UNDER/OVER_BUDGET or AFFORDABILITY_UNDETERMINED. No open issues.
S4.4 | files: data/recipes/{spaghetti-bolognese,pasta-tomato-tuna,minestrone,shakshuka,lentil-soup,chickpea-curry,egg-fried-rice,chicken-vegetable-stir-fry,chili-con-carne,chicken-roasted-potatoes}.json, data/ingredients.csv (+ing_069 oregano, +ing_070 bay leaf, +ing_071 coconut milk), data/skus.csv (+sku_092–094), data/prices/template.csv (+sku_092–094)
validate:data passes (71 ingredients, 94 skus, 22 recipes). All DRAFT, adapted to Georgian supermarket ingredients (no mandatory parmesan/fresh basil). Open: quantities and doneness guidance need human review before publishing.
S5.1 | files: apps/mobile/src/ui/theme.ts, ui/{Screen,Button,TextField,Stepper,Chip,MoneyText,StatusBadge,EmptyState,ErrorState,index}.tsx/ts, src/i18n/{ka,en}.json, src/i18n/index.ts, src/store/{onboarding,index}.ts, src/data/supabase.ts, app/_layout.tsx, app/(tabs)/_layout.tsx+5 screens, app/(onboarding)/_layout.tsx+index.tsx
Typecheck clean. i18next ka default + en fallback; zustand draft persisted to AsyncStorage; five tabs + onboarding stack; design tokens (teal #0D7C66, system font for Georgian). Open: expo start blocked by auto-mode hook — verify boot manually.
S5.2 | files: packages/core/src/request.ts, request.test.ts; apps/mobile/app/(onboarding)/{city,branch,household,meals,schedule}.tsx, index.tsx updated; i18n/{ka,en}.json extended; .expo/types/router.d.ts updated for new routes
Tests: 16 passing (request validation + hash). Typecheck clean. Branch screen fetches from Supabase REST API, falls back to seed data. @expo/vector-icons not installed — using emoji as decorators. Open: verify onboarding flow boots on device.
S5.3 | files: packages/core/src/index.ts (re-exports), apps/mobile/tsconfig.json (paths), src/store/plan.ts, src/data/ingredients.ts, app/_layout.tsx, app/(onboarding)/{kitchen,diet,allergies,dislikes,budget,review}.tsx, schedule.tsx updated, _layout.tsx screens registered, i18n/{ka,en}.json, .expo/types/router.d.ts updated
Typecheck clean. Screens 07–15 built; root redirects to onboarding when no plan; strict mode locked when allergies selected; budget AT-05 (typing 240 → 24000 tetri); review blocks Generate on validation codes. Open: ingredient aliases are static fixture — replace with Supabase fetch in Day 7.
S5.4 | files: data/recipes/{egg-and-sulguni-scramble,matsoni-with-fruit-and-oats,buckwheat-with-mushrooms,potato-and-egg-skillet,oatmeal-with-apples,pancakes,tomato-and-white-bean-soup,pasta-with-lentils}.json, data/ingredients.csv (+ing_072 honey, +ing_073 cinnamon), data/skus.csv (+sku_095–096), data/prices/template.csv (+sku_095–096)
validate:data passes (73 ingredients, 96 skus, 30 recipes). All DRAFT, adapted to Georgian supermarket ingredients. Open: quantities and doneness need human review before publishing.
routing-fix | files: src/store/plan.ts (+_hasHydrated via onRehydrateStorage), app/_layout.tsx (removed broken useEffect redirect), app/(tabs)/index.tsx (Redirect to onboarding when !savedPlan && hasHydrated)
Root cause: router.replace in root layout useEffect fires before navigation is ready; onFinishHydration race condition. Fix: Redirect from mounted child screen, hydration tracked via persist.onRehydrateStorage. Typecheck clean.
onboarding-fixes | files: app/(onboarding)/{meals,kitchen,diet,dislikes}.tsx, src/store/onboarding.ts, src/i18n/{ka,en}.json
Ionicons replace emojis in meals+kitchen; air fryer added (airFryer key in kitchen type); freezer label fixed (საყინულე); diet time-chips switched to flexWrap View (cut-off fix); dislikes TextInput autoCorrect=false+autoCapitalize=none for Georgian input. Typecheck clean.
S6.1 | files: packages/core/src/pricing/importRules.ts, importRules.test.ts, scripts/import-catalog.ts, scripts/import-prices.ts
Tests: 12 passing (AT-27, AT-28, AT-29, AT-30, unknown sku). Dry run: catalog 73 ing/96 skus/225 aliases/0 published recipes; prices 96 quarantined (template has no prices yet). Open: recipes all DRAFT — none import until published.
S6.2 | files: src/data/{catalog,localIngredients,localSkus,localOffers,localRecipes}.ts, app/(onboarding)/generate.tsx, src/store/plan.ts, review.tsx, _layout.tsx, i18n/{ka,en}.json
Generation screen with 5 real stages (filter→portions→basket→prices→saved). PlanRevision saved with frozen basket snapshot. Local catalog fallback loads 73 ingredients, 96 SKUs, 30 recipes from bundled data. Typecheck clean. Open: recipes still DRAFT — generation will find 0 eligible until published.
S6.2-fix | files: packages/core/src/planner/search.ts (maxIterations 500→5000), apps/mobile/app/(onboarding)/meals.tsx (removed snack option)
Root cause: beam search maxIterations=500 too low — 7-day×3-meal plan needs ~2600 iterations, search timed out with only incomplete candidates → NO_SAFE_FEASIBLE_PLAN. Secondary: snack offered in UI but 0 recipes have snack mealSlot. 141 tests pass, typecheck clean.
S6.3 | files: src/features/plan/{WeekView,MealCard,RecipeDetail}.tsx, app/(tabs)/week/{_layout,index,recipe}.tsx, src/data/localIngredientNames.ts, src/store/plan.ts, app/(tabs)/_layout.tsx, app/(onboarding)/generate.tsx, i18n/{ka,en}.json
Week tab shows 3 alternative tabs (Cheapest/Easiest/Variety), total with coverage info, budget headroom, day sections with meal cards. Recipe detail: Georgian name, times, equipment, scaled ingredients, allergens, steps, price. Null price → "ფასი უცნობია". No "saved ₾X" text. Typecheck clean.
S6.4 | files: packages/core/src/planner/swap.ts, swap.test.ts; apps/mobile/src/features/plan/SwapSheet.tsx, MealCard.tsx (onSwap prop), WeekView.tsx (SwapSheet host); store/plan.ts (applySwap/undoSwap/previousRevision); i18n/{ka,en}.json
Tests: 9 passing (AT-37: shared onion pack kept, cart diff -20 tetri; AT-38: undo restores basket+pantry reservations exactly). computePlanBasket exported. Undo restores by storing previousRevision (1-deep stack). Typecheck clean.
S6.5 | files: packages/core/src/planner/search.ts + search-{types,index,cost,score,state,beam,finalize}.ts, budget.ts (fitsBudget), recipes/schema.ts (optional protein/seasons/portable/noCook); test/search-engine.test.ts, test/fixtures/plan-fixtures.ts
Production search: suitability once per recipe, meal-type index, safe-SKU pack coster with memoised marginal cost, O(1) delta scoring, beam over batches+leftovers with cookingDates. Hard: ≤2 per week (Variety ≤1), ≥2-day gap, meal-type fit, strict budget ceiling. Warnings: INSUFFICIENT_RECIPE_VARIETY/RECIPES, EMPTY_SLOT_NO_CANDIDATES, NO_COOK_RECIPES_INSUFFICIENT, BUDGET_TIGHT_PARTIAL, SEARCH_TIMEOUT; failureReasons top 3, cheapestTotalTetri.
Tests: 33 passing (T1–T12 + strict partial, no-cook, Mon+Thu, unsafe SKU, 150 recipes; 500 recipes ≈35 ms). Typecheck clean. Changed search.test "cheapest <= others" to compare equally-filled options.
Open: UI ignores PlanOption.meals/unfilledSlots (leftover and batch-cooked meals not shown yet); app passes no cookingDates/budgetMode/portableLunch; recipe data has no protein/seasons/noCook tags yet (protein falls back to ingredient category).
S6.6 | files: packages/core/src/planner/search-{spans,context,output}.ts (new), search{,-types,-beam,-score,-state,-finalize}.ts; test/search-cooking.test.ts, test/search-span-warnings.test.ts
Meal-prep spans: each cooking day feeds eating days until the next one; days before the first cooking day roll +7 (Sat feeds Sat/Sun/next Mon). Meals come only from their span's cooking day, or fresh if noCook / quick breakfast (activeMin<=15). Cooked dish needs fridgeDays >= span-1; next-day reheats allowed; no fridge = same-day only. Convex per-day minutes penalty + soft maxCookMinutesPerDay.
Response: meal type fresh|leftover|quick, cookSlotId/sourceCookSlotId, scaledServings; cook slot id/type/feeds; days[] (isCookingDay, estimatedCookingMinutes, spans); spans[]; summary. Result notes+warnings: NO_FRIDGE_COOKING_DAYS_SHORT, LEFTOVER_IMPOSSIBLE, SPAN_TOO_LONG_LIMITED_OPTIONS; plan warning COOKING_TIME_OVER_LIMIT.
Tests: 42 search tests passing (T1–T12 + rollover, span warnings, time limit). Typecheck clean. Every-day cooking now yields zero leftovers (was: reheats across days).
Open: UI items 12–14 (badges, cooking-day header/tint, per-day minutes) not done — app stores only cookSlots, needs meals/days persisted; app sends no cookingDates/maxCookMinutesPerDay yet.
S6.7 | files: apps/mobile/src/features/plan/{MealBadge,DaySection}.tsx (new), MealCard.tsx, WeekView.tsx; src/store/{plan,index}.ts; app/(onboarding)/generate.tsx; src/ui/theme.ts; i18n/{ka,en}.json
Week view renders eaten meals (not cook slots): badges 🔥 მომზადება / 🍱 ნარჩენი + "მომზადებულია შაბათს" / ⚡ სწრაფი; leftovers show "cost counted on cooking day" instead of a price. Cooking days: tint + orange left border, 👨‍🍳 სამზარეულო დღე, ≈ minutes, "food for N days". Summary line: cooking days · hours · avg · recipes.
Revision now stores meals/days/summary (optional; old saved plans fall back to cook slots). generate passes cookingDates, leftovers, maxCookMinutesPerDay; maxCookingMinutes is no longer a per-recipe filter. Swap updates the batch's leftovers too.
Typecheck clean; not run on device. Web preview crashes in SSR (AsyncStorage needs window) — pre-existing.
Open: swap key date|mealType is ambiguous when one cooking day has two batches of the same meal type (stew + Monday dish); swap candidates ignore spans/fridgeDays.
S6.8 | files: packages/core/src/planner/swap.ts, swap-batches.test.ts (new); apps/mobile/src/store/{plan,index}.ts, src/features/plan/SwapSheet.tsx, app/(onboarding)/generate.tsx
Swap targets a batch by cook slot id (legacy "date|mealType" still works), so Sat stew and the Sat-cooked Monday dish are swapped separately. Pricing now uses batch servings directly (was: re-expanded eat slots, which under-priced batches feeding 2+ days and dropped one of two batches sharing a key).
Replacement must fit every meal type the batch is eaten as, keep fridgeDays until its last fed day, and stay quick for quick slots. Saved cook slots carry feeds/eatenAs/type.
Tests: 16 swap tests passing (9 existing + 7 new). Typecheck clean. Not run on device.

S6.9 | files: packages/core/src/planner/{search-types,search-spans,search,search-finalize,search-output}.ts; search-coverage.test.ts (new)
Engine no longer auto-adds cooking days for unreachable eating days. generatePlans now returns uncoveredDays[] ({date, cookDate, gap, reason}) — eating days past max fridgeDays reach of their cooking day — and each PlanDay carries uncovered: boolean so uncovered days show an empty/"no meal" state, never silently blank.
Tests: 50 search tests passing (T1–T4 added: Wed/Sat/Sun cook Tue → Sat+Sun uncovered; all-7 cook Mon+Thu covered; partial plan flags UNCOVERED days; fully covered → []). Typecheck clean.
Open: mobile UI not wired — generation-screen warning + "continue anyway"/"change schedule", uncovered-day empty state, "5/7 covered" summary, schedule-screen long-gap hint. Core API ready for all four.

S6.9-ui | files: apps/mobile/app/(onboarding)/{generate,schedule}.tsx; src/features/plan/{DaySection,WeekView}.tsx; src/store/{plan,index}.ts; i18n/{ka,en}.json
Generate screen now pauses before the plan when uncoveredDays>0: amber warning listing the day names + "განრიგის შეცვლა" (→ schedule) / "მაინც გაგრძელება" (→ partial plan). Revisions persist uncoveredDays.
Week view: uncovered days render an amber section; days with no meal show the "ამ დღეს საჭმელი არ არის დაგეგმილი" empty state; summary adds "{covered}/{total} დღე დაფარულია" when any day is uncovered. Schedule screen shows a long-gap hint when a cooking-day gap is 4+ days.
Typecheck clean (core + mobile); not run on device.

S6.9b | files: core planner/{week-dates,search-output,search-types,search}.ts; mobile (onboarding)/generate.tsx, features/plan/DaySection.tsx
Root cause of day shift + missing Sunday: generate.tsx built local-midnight Dates and called toISOString(), so in UTC+4 every chip index landed one day early (Tue→Mon, Sun→Sat). Replaced with core weekDatesFromIndices/nextMondayIso (string date math, TZ-safe); dev-only console traces of indices→dates→spans→uncovered.
PlanDay.slotStatus[] (PLANNED/UNCOVERED/UNFILLED per requested meal); DaySection shows the "no meal planned" box per empty slot, whole-day box only when all slots are empty.
Tests: slots-week T1/T2 + coverage T3/T4; 61 search/slots tests pass, typecheck clean. Not run on device. Note: Saturday is only uncovered if no eligible dish keeps 4+ days (catalog has 4 such recipes).
S7.1 | files: packages/core/src/shopping/session.ts (+session.test.ts); mobile src/store/shopping.ts, features/shopping/{GroceryList,ShoppingMode}.tsx, app/(tabs)/shopping/{_layout,index,mode}.tsx; i18n/{ka,en}.json; store/index.ts
Tests: 12 passing (AT-43, AT-44, weighed, not_available). Idempotent event sourcing — rebuildSession replays events, deduplicates by id; persisted in AsyncStorage. Screen 19: grouped by category, 3 sections (To Buy/At Home/Bought), status dots, pack counts, prices. Screen 20: check/uncheck, paid-price entry sheet, weighed-produce weight+price sheet, mark unavailable; NOT_AVAILABLE leaves paidTetri null. Typecheck clean.
S7.2 | files: core/shopping/totals.ts (+totals.test.ts), pricing/basket.ts (+observedAt field); mobile store/{reprice,plan,index}.ts, features/{plan/WeekView,shopping/{SpendingReview,PriceChangeSummary,GroceryList}}.tsx, app/(tabs)/shopping/index.tsx, app/(onboarding)/generate.tsx, i18n/{ka,en}.json
Tests: 9 passing (AT-40, AT-41, AT-24/25, null-price→null, not_available→null, pantry-covered excluded, lineDeltas, empty session). computeSpending returns planned/current/paid/remaining/lineDeltas. Reprice button on week screen (request-number race guard); price change summary (↑↓ with observedAt); Screen 29 spending review (3 columns). Typecheck clean.
S7.3 | files: core/planner/pantry.ts (+consumePantryBatches, ConsumeOutcome), pantry.test.ts (+3 tests); mobile store/{pantry,index}.ts, app/(tabs)/pantry.tsx, features/plan/{RecipeDetail,WeekView}.tsx, app/(tabs)/week/recipe.tsx, i18n/{ka,en}.json
Tests: 8 passing (5 existing + 3 new: consume-exact, consume-INSUFFICIENT, expired/unconfirmed-excluded). Pantry tab: add/edit/delete batches with qty/unit/expiry/confirmed flag; 14-day stale warning. Mark-as-cooked on recipe detail (cookSlotId idempotency via cookedSlotIds); consuming >available blocked. Previewed plan never reduces pantry (button only shown for saved slots). Typecheck clean.
S7.4 | files: mobile app/(tabs)/profile.tsx, src/features/settings/BranchPicker.tsx, i18n/{ka,en}.json
Language switch (ka/en persisted to onboarding store + i18n), branch picker modal (AT-54: change triggers reprice prompt), strict allergy mode toggle, delete-all-data with Alert confirmation (clears AsyncStorage + all stores, returns to Welcome). About section with three Georgian disclaimers. Typecheck clean.
Unavailable-swap | files: core/planner/{affected.ts (new), swap.ts (+excludeIngredients), swap-exclude.test.ts (new)}, core/shopping/session.ts (+ingredientId, unavailableIngredientIds) (+session.test.ts); mobile features/shopping/{UnavailableSheet.tsx, useUnavailable.ts (new)}, features/plan/{swapRequest.ts, useReplaceFlow.ts (new), SwapSheet, WeekView, MealCard}.tsx, app/(tabs)/shopping/{mode,index}.tsx, i18n/{ka,en}.json
Tests: 13 new swap-exclude (T1 getAffectedRecipes, T2 single exclude, T3 multi exclude, T4 empty never relaxed) + 2 session; swap/session/totals 52 passing. Typecheck clean.
Flow: ✕ in shopping mode stores NOT_AVAILABLE with ingredientId → sheet lists affected dishes (day, meal, qty) with Replace/Skip/Skip all; no candidate → "no alternative", Skip only. Replace → week tab ?highlightSlot&excludeIngredient: red border + badge, auto-scroll, swap sheet excludes every unavailable ingredient; swap clears params, basket/list come from the new revision. Skipped dishes get ⚠️ badge; week total goes partial.
Decisions: exclusion is strict (optional uses of an excluded ingredient also drop a candidate); getAffectedRecipes lists only demanded (non-optional) uses. Normal swaps on unflagged cards are unfiltered but Alert at once if the new dish needs an unavailable ingredient.
Open: not run on a device yet. WeekView.tsx is 333 lines and SwapSheet.tsx 273 (both were over 200 before), worth splitting. Unavailable events persist after the swap removes the line (harmless; partial note now counts only lines still in the basket).
WeekView split | WeekView.tsx 333→142 lines: summary card + reprice → WeekSummaryCard.tsx, DayCard/cardsByDate → weekCards.ts, highlight auto-open/scroll → useHighlightScroll.ts. No behavior change; typecheck clean, not run on device. SwapSheet.tsx still 273 (115 are styles).

Schedule-validation | files: core/planner/schedule-validation.ts (+schedule-validation.test.ts), core/index.ts; mobile app/(onboarding)/schedule.tsx, i18n/{ka,en}.json
validateSchedule(): rule order no-eating → no-cooking → leftovers-off-mismatch → eating-before-first-cook → long-gap warning. Pure, structured result; UI maps codes to i18n (range + first-cook day interpolation, contiguous→"Mon-Thu").
Tests: 8 passing (T1-T6 as spec'd + long-gap on/off). Continue button disabled on any error; ⛔ red errors / 💡 warning rendered between leftovers toggle and button. Typecheck clean. Not run on device.

S9.1 | files: supabase/migrations/0002_ai.sql, scripts/sync-catalog.ts, apps/mobile/src/data/catalog.ts, package.json (+dotenv, sync:catalog)
Pushed 0001+0002 to SAZRA_MAIN. Sync counts match data/: 73 ingredients, 225 aliases, 96 SKUs, 30 recipes, 96 offers. Typecheck clean; remote equals bundled data.
OPEN: the app gets no Supabase keys (app.json has no extra), so it still uses bundled data; needs app.config.js. Not run on device or in airplane mode. No screen shows catalog cache age.
OPEN: .env has a line without KEY= that makes the Supabase CLI fail (pushed from a temp copy). scripts/import-{catalog,prices}.ts use wrong table names (plural).

S9.2 | files: supabase/functions/{deno.json, ai-gateway/index.ts, _shared/{cost,budget,retry,schemas,json-schema,tool-choice,anthropic,db}.ts, _shared/prompts/*.md}, packages/core/{test/ai-shared.test.ts, tsconfig.json (+allowImportingTsExtensions, rootDir ../..)}
Tests: ai-shared 26 passing (cost, budget, retry, schemas incl. P4/core field parity, json-schema, tool choice). Typecheck clean. Prices: Haiku 5.5 $0.10/$0.50, Sonnet 5.5 $2/$10, batch half, web search $10/1000.
Decisions: Sonnet 5.5 rejects forced tool_choice → Haiku forced, Sonnet auto+strict (no tool call = validation failure, one retry). Own zod→JSON Schema converter (no new dep). PostgREST via fetch (no supabase-js). Guard runs before each attempt; ai_enabled missing = off.
OPEN: Deno not installed locally, so _shared resolution is unverified until `functions deploy`. Deploy/curl/ai_call_log row not yet confirmed by user. Function deployed --no-verify-jwt (new sb_publishable keys are not JWTs): budget is the only hard cost cap. Prompt .md files need static_files in config.toml before a route loads them. Quarantine = log status only (no table).

S9.3 | files: scripts/ai/{smoke.ts, lib/{client,request,store}.ts, lib/client.test.ts}, .gitignore (data/ai-runs/), package.json (+@anthropic-ai/sdk, ai:smoke)
Tests: 4 passing (npx vitest run scripts/ai). ai:smoke live: 2/2 valid Haiku batch, $0.000070; rows written to ai_call_log.
Notes: runSync reuses _shared callTool (fetch), batches use the SDK. One retry round as a second batch; resume with `npm run ai:smoke -- <runId>`.
Open: not covered by `npm test` / `npm run typecheck` (checked by hand). A crash between log insert and results.jsonl write logs that result twice.

## S10.1 Ingredient expansion: done
Files: data/ingredients.csv (73→219, new columns g_per_piece, g_per_ml, nutrition_group), data/aliases.csv, scripts/validate-data.ts.
Tests: npm run validate:data OK (219 ingredients, 809 aliases, 30 recipes).
Open: review ing_051 (cumin titled კამა = dill); no almond/pistachio/cashew (no allergen code); old rows mostly lack lat aliases; adjika tagged walnut+celery to be safe.

## S10.2 USDA nutrition table: done for first 20 + rice (full run is manual)
Files: scripts/ai/match-nutrition.ts, scripts/ai/lib/{usda,match}.ts (+usda.test.ts), data/nutrition.csv (12 rows), data/review/nutrition-review.csv.
Run --limit 20: 10 accepted, 10 review; tomato accepted on re-run, rice (0.7) added by hand. Cost $0.0038 all attempts. Tests: vitest scripts/ai 13/13.
Open: data/usda/foundation lacks food.csv + food_nutrient.csv, so SR Legacy only; re-download before the full run (matched rows are skipped on later runs).

## S10.3 Nutrition in core + first audit: done
Files: core/src/nutrition/{compute,bands}.ts, recipes/validate.ts (PUBLISHED gate, warnings), scripts/{audit-nutrition,validate-data}.ts, scripts/lib/nutrition-data.ts. Tests: nutrition + recipes 25/25; typecheck and validate:data not run.
Audit: 3 publishable, 3 out of band (chikhirtma, lentil-soup, matsoni-with-fruit-and-oats), 24 no data (19 ingredients lack rows; canned tomato 7, bell pepper 6).
Open: validate:data should now fail for those 27; fill the rows, fix portions. 5 g spice limit is applied to all negligible lines combined. Audit used uncommitted data/nutrition.csv.
S10.3 follow-up: 16 blocking ingredients filled from SR Legacy (fdcIds picked in session, values copied by code). Audit now 16 publishable, 11 below band, 3 without data: sulguni, imeretian cheese, tkemali (need label values).
S10.3 follow-up 2: sulguni, imeretian cheese, tkemali added as source label, approximate, from user estimates (not real labels; verify against a product). Audit: 19 publishable, 11 below band, 0 without data.
