# Day 7: Shopping, the three amounts and pantry

Goal: you can shop offline from the list, record what you actually paid, reprice the basket, and
see planned, current and paid as three separate numbers.

Token budget: target 8% of weekly, stop at 10%.
Spec references: sections 1.1, 4.5 (saved plan rules), 8.4, 9 (screens 19, 20, 26, 29, 30, 33),
10, 13.2 (original pages 2, 5, 10, 13-16, 23).

## S7.1 Grocery list and offline shopping mode (Sonnet)

Core: `shopping/session.ts`. A shopping event has a client UUID, line id, type (CHECK, UNCHECK,
QTY, PAID, NOT_AVAILABLE, WEIGHED), quantity, paid tetri and local time. Applying the same event id
twice changes nothing. State is rebuilt from the event list, so a restart loses nothing.
Screens: 19 Grocery list (need, pantry offset, packs, product, price and status, to buy / at home /
bought), 20 Shopping mode (check, paid price entry, weighed produce actual, not available).

Acceptance tests:
- AT-43: check a line offline, restart the app: still checked; the event exists once.
- AT-44 (local): the same event applied twice does not double the paid quantity.
- A weighed line stores the actual weight and paid amount, replacing the expected range.
- A NOT_AVAILABLE line makes the remaining estimate partial, never zero.

```
/clear
/model sonnet
Ticket S7.1. Read the S7.1 section of docs/day-07.md. Core first: packages/core/src/shopping/
session.ts with tests (run only: npm test -w @sazra/core -- session). Then screens under
apps/mobile/app/(tabs)/shopping/ and src/features/shopping/. Read only files you edit, src/ui,
src/store and core exports. Run: npm run typecheck. Update docs/PROGRESS.md, commit, stop.
```

## S7.2 Planned vs current vs paid, reprice and spending review (Sonnet)

Core: `shopping/totals.ts` returns planned total (frozen snapshot), current estimate (latest
offers, same demands), paid so far, remaining estimate (unbought lines only) and per-line deltas.
App: a "Reprice this basket" action that refetches offers and recomputes the current basket; each
refresh carries an increasing request number and an older response is ignored. A price change
summary (screen 33, simplified) lists changed lines with old and new price and observed date.
Screen 29 Spending review shows the three amounts side by side with labels.

Acceptance tests:
- AT-40: after a price change, original, current and paid are three distinct values on screen.
- AT-41: a pack bought above the quote raises paid; the remaining forecast is unaffected.
- AT-24 and AT-25 (app level): repricing updates current only; the saved plan total never moves.
- AT-65: refresh B returns after refresh A but is older: it is ignored.

```
/clear
/model sonnet
Ticket S7.2. Read the S7.2 section of docs/day-07.md and section "Core contracts" in
docs/architecture.md. Core first: shopping/totals.ts with tests (run only:
npm test -w @sazra/core -- totals). Then the reprice action, the change summary and screen 29.
Run: npm run typecheck. Update docs/PROGRESS.md, commit, stop.
```

## S7.3 Pantry manager and "mark as cooked" (Sonnet)

Screen 26 Pantry manager: batches with amount, unit, expiry, confirmed flag; edit, consume, add.
"Mark as cooked" on a recipe consumes the reserved pantry amounts and creates a leftover batch
when the recipe made extra servings. After shopping, bought items can be moved into the pantry
with their real quantity, ready for next week. Warn when a batch has not been confirmed for 14 days.

Acceptance tests: marking cooked twice consumes once; consuming more than available is blocked;
a previewed (unsaved) plan never reduces pantry (spec 8.4).

```
/clear
/model sonnet
Ticket S7.3. Read the S7.3 section of docs/day-07.md. Extend packages/core/src/planner/pantry.ts
only where the tests need it (run only: npm test -w @sazra/core -- pantry). Then the pantry tab
under apps/mobile/app/(tabs)/pantry/. Run: npm run typecheck. Update docs/PROGRESS.md, commit, stop.
```

## S7.4 Settings, next week and data deletion (Sonnet)

Screen 30 (simplified): language, branch change, strict allergy mode, reuse last week, delete all
local data. The About screen with disclaimers comes on Day 8.

Acceptance tests:
- AT-54: changing branch after a saved plan asks for a reprice in the new branch; meals stay
  until the user confirms.
- AT-66: reusing last week's plan shows its old prices as dated until a reprice completes.
- Delete all local data returns the app to Welcome with nothing left in AsyncStorage.

```
/clear
/model sonnet
Ticket S7.4. Read the S7.4 section of docs/day-07.md. Work in apps/mobile/app/(tabs)/profile/ and
src/features/settings/. Read only files you edit, src/ui, src/store and core exports.
Run: npm run typecheck. Update docs/PROGRESS.md, commit, stop.
```

## Cut line

S7.3 loses the "move bought items into pantry" step. S7.4 keeps only language, branch change and
delete.

## End of day

/usage, log it. Do a real test: take the list to your branch and shop with the app in airplane
mode for at least part of the trip. Write down what broke.
