# Day 6: Real data in, plans out

Goal: your observed prices and reviewed recipes are in Supabase, the app generates and saves a
real plan on the phone, and you can open, read and swap meals.

Token budget: target 9% of weekly, stop at 11%.
Spec references: sections 4.5, 9 (screens 16-18, 21, 23), 14 (original pages 5, 12-13, 24).

## S6.1 Catalog and price import scripts (Sonnet)

Build `scripts/import-catalog.ts` (upserts ingredients, aliases, SKUs and PUBLISHED recipes only)
and `scripts/import-prices.ts <csv> --branch <id> [--apply]`. Without --apply it is a dry run that
prints counts: accepted, quarantined (with reason), superseded, unchanged. Rules (spec 4.5):
sku must exist; price converts with parseGelInput; negative or zero is quarantined; a change of
more than -60% or +100% against the current ACTIVE offer is quarantined for your review; the same
sku + observed_at twice is accepted once; an observation older than the current ACTIVE offer never
replaces it; the previous offer becomes SUPERSEDED, history is never deleted. Uses the Supabase
service role key from .env, which must never be imported anywhere under apps/.

Acceptance tests (unit tests on the pure validation function):
- AT-27: negative price is quarantined, not published.
- AT-28: 19.90 -> 0.19 is quarantined as an anomaly.
- AT-29: the same row twice gives one accepted change.
- AT-30: an older observation arriving after a newer one does not overwrite it.
- Unknown sku_id is reported with its line number.

```
/clear
/model sonnet
Ticket S6.1. Read the S6.1 section of docs/day-06.md. Put validation in
packages/core/src/pricing/importRules.ts (pure, tested) and the I/O in scripts/. Read only
pricing/status.ts, money.ts and types.ts besides the files you create.
Run only: npm test -w @sazra/core -- importRules
Then run both scripts in dry-run mode against my data and show me the summary.
Update docs/PROGRESS.md, commit, stop.
```

Manual (10 min): read the dry-run summary, fix any quarantined rows that are your typos, then
run both scripts with --apply.

## S6.2 Catalog cache and plan generation (Sonnet)

Build `apps/mobile/src/data/catalog.ts`: fetch city, branches, ingredients, aliases, SKUs, ACTIVE
offers for the chosen branch and PUBLISHED recipes; cache with fetched_at; offline shows the cache
with its age and never says "updated". Screen 16 Generation progress: real stages (recipes
filtered, portions allocated, basket mapped, prices checked, plan saved), each stage is a real
call into core; work is chunked so the UI stays responsive; cancel and retry. Saving creates a
plan revision whose planned basket snapshot is frozen (deep copy, never mutated).

Done when: on your phone, onboarding then Generate produces a saved plan from your real prices.

```
/clear
/model sonnet
Ticket S6.2. Read the S6.2 section of docs/day-06.md. Read the exports of
packages/core/src/index.ts, apps/mobile/src/store/ and src/data/supabase.ts. Build
src/data/catalog.ts, src/features/planning/ and the generation screen. Do not modify core.
Run: npm run typecheck, then test on device. Update docs/PROGRESS.md, commit, stop.
```

## S6.3 Weekly result, day view and recipe detail (Sonnet)

Screens: 17 Weekly result (default option plus two alternatives as tabs; planned total,
coverage "17 of 18 items priced", headroom, status badges with observed date, cook and leftover
markers; Save freezes the snapshot), 18 Day view (simple list by day and meal, skip a meal with
a basket diff shown before confirming), 21 Recipe detail (Georgian name, times, equipment,
servings, scaled ingredients, allergens, price contribution, steps).

Acceptance tests: a null price line shows "price missing", never ₾0.00 (AT-64); the total shows
"partial" when completeTotal is null; no "saved ₾X" text anywhere (spec 9.1).

```
/clear
/model sonnet
Ticket S6.3. Read the S6.3 section of docs/day-06.md. Build screens under
apps/mobile/app/(tabs)/week/ and src/features/plan/ using src/ui components. Read only files you
edit, src/ui/index.ts, src/store/ and the core exports. Run: npm run typecheck.
Update docs/PROGRESS.md, commit, stop.
```

## S6.4 Swap a meal with a whole-basket diff (Sonnet)

Core: `planner/swap.ts` returns 3-6 eligible alternatives for one slot, each with the incremental
whole-basket delta (re-run pack optimization on the full week, so shared onion or rice packs are
handled correctly). Applying a swap creates a new plan revision; Undo restores the previous
revision exactly. UI: a bottom sheet from the day view.

Acceptance tests:
- AT-37: swap Thursday pasta for bean stew: other slots unchanged, shared onion pack kept, cart
  diff correct.
- AT-38: Undo restores recipe, packs and pantry reservations exactly.

```
/clear
/model sonnet
Ticket S6.4. Read the S6.4 section of docs/day-06.md. Core first: packages/core/src/planner/swap.ts
with tests (run only: npm test -w @sazra/core -- swap), reading only the exports of search.ts,
basket.ts and pantry.ts. Then the bottom sheet in src/features/plan/. Run: npm run typecheck.
Update docs/PROGRESS.md, commit, stop.
```

## Cut line

Skip meal in the day view moves to the backlog. Swap without Undo is not acceptable; if budget is
tight, ship swap on Day 7 morning instead.

## End of day

/usage, log it. Generate a plan for your own household and write down three things that look
wrong. Those are tomorrow's first inputs, in words, not screenshots.
