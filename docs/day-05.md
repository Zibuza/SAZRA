# Day 5: App shell and onboarding

Goal: a Georgian-first Android app that walks a household through setup and produces a valid,
immutable plan request for the Day 4 engine.

Token budget: target 8% of weekly, stop at 10%.
Spec references: sections 9 (screens 01-15), 9.1, 9.2 (original pages 10-12, 15).

UI rule for every ticket today: describe layout problems to Claude in words. Send a screenshot
only when words fail, because each image adds a lot of tokens and stays in the session.

## S5.1 Shell, design tokens, i18n and state (Sonnet)

Build: Expo Router layout with an onboarding stack and the five tabs; set the app display name to "Sazra" (app.json name and slug); `src/ui/` with a small set
of components (Screen, Button, TextField, Stepper, Chip, MoneyText, StatusBadge, EmptyState,
ErrorState) using 48 dp minimum touch targets and no status shown by colour alone; i18next with
`ka.json` (default) and `en.json`; zustand store persisted to AsyncStorage for onboarding draft
(autosave after every valid field); `src/data/supabase.ts` reading URL and anon key from env.
Include Georgian and English labels for the explanation codes from Day 3.

Done when: the app starts in Georgian, the language switch works, and the draft survives an app
restart.

```
/clear
/model sonnet
Ticket S5.1. Read the S5.1 section of docs/day-05.md. Work only in apps/mobile/. Do not read
packages/core except packages/core/src/suitability/codes.ts for the code list.
No UI kit dependencies. Run: npm run typecheck and start the app once to check it boots.
Update docs/PROGRESS.md, commit, stop.
```

## S5.2 Plan request builder and onboarding part A (Sonnet)

Core first: `packages/core/src/request.ts` with buildPlanRequest(draft) and validate (spec 9.2):
country fixed GE, city mandatory, branch mandatory, at least one person, at least one meal type,
at least one eating day, budget positive tetri with a sanity max, a constraint hash
(stable JSON + hash) so a saved request is immutable.
Screens: 01 Welcome (language, start; demo data clearly labelled fictional), 02-03 City and
branch (Tbilisi, list branches from Supabase, show "prices observed manually" note and last
price date), 04 Household (adults, children, child portion factor shown as estimate), 05-06
Meals and schedule (meal toggles, eating days, cooking days, leftovers on or off).

Acceptance tests (core): missing branch, zero people, no meal type, budget 0 each return a
specific validation code; the same draft gives the same hash; changing one field changes it.
AT-02 in MVP-0: there is no GPS at all; manual city and branch selection completes onboarding.

```
/clear
/model sonnet
Ticket S5.2. Read the S5.2 section of docs/day-05.md. Build packages/core/src/request.ts with
tests first (run only: npm test -w @sazra/core -- request), then the four screens in
apps/mobile/app/(onboarding)/ using components from apps/mobile/src/ui/. Read only the files you
edit plus src/ui/index.ts and src/store/. Update docs/PROGRESS.md, commit, stop.
```

## S5.3 Onboarding part B and review (Sonnet)

Screens: 07 Kitchen (stove, oven, microwave, fridge, freezer; none is allowed), 08-09 Diet and
style (hard diet separate from soft cuisine preferences and a hard time cap), 11 Allergies (none,
list, strict mode on by default), 12 Dislikes (search with Day 2 searchIngredients, "never" vs
"prefer to avoid"), 13 Pantry quick add (ingredient, amount, unit, confirmed; unknown amount
allowed but labelled as not counted), 14 Budget (exact GEL field, contingency, shows that prices
are estimates), 15 Review (every field editable, shows validation codes in plain Georgian, the
"Generate" button creates the immutable request).

Acceptance tests: AT-05 UI: typing 240 stores 24000, no slider changes it; allergy strict mode
cannot be skipped with a generic "continue anyway"; review blocks Generate while any validation
code is present.

```
/clear
/model sonnet
Ticket S5.3. Read the S5.3 section of docs/day-05.md. Build the screens in
apps/mobile/app/(onboarding)/ with src/ui components and the store. Use core request.ts and
text.ts, do not modify them. Read only the files you edit plus src/ui/index.ts, src/store/ and the
exports of packages/core/src/index.ts. Run: npm run typecheck. Update docs/PROGRESS.md, commit, stop.
```

## S5.4 Recipe batch 3: 8 breakfast and budget recipes (Sonnet)

Same prompt as S4.4, with "the 8 breakfast and budget recipes" instead of the international ones.
Manual review afterwards (about 30 min), then set PUBLISHED.

## Cut line

Pantry quick add (13) moves to the Day 7 pantry manager. Screens 08 and 09 merge into one.

## End of day

/usage, log it. Price collection must be finished tonight: fill data/prices/<date>.csv from the
template. Run `npm run validate:data`.
