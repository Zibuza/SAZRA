# Day 1: Foundation, money and the catalog database

Goal: a working monorepo, a strict TypeScript core with money and unit rules under test, and the
Supabase catalog schema seeded with Tbilisi and one branch.

Token budget: target 8% of your weekly limit, stop at 10%. Log /usage before and after each ticket.
Spec references: sections 0, 2, 11, 11.1, 13.1 (original pages 1-3, 16-20, 23).

## Before you start (manual, no tokens, about 45 min)

1. Install Node 20 LTS, Git, Android Studio (for the emulator) or Expo Go on your Android phone.
2. Create a free Supabase project. Copy the project URL and anon key into a local `.env` file
   (never commit it). Create an Expo account.
3. Create an empty folder `sazra`, run `git init`, copy CLAUDE.md and docs/ from
   this pack into it, and make the first commit.
4. Check `echo $ANTHROPIC_API_KEY` prints nothing, so Claude Code uses your subscription.
5. Start `claude` in the folder, run `/usage`, and write the weekly % in docs/PROGRESS.md.

## S1.1 Scaffold the monorepo (Opus, plan mode)

Build: npm workspaces with `apps/mobile` (Expo, Expo Router, TypeScript strict) and
`packages/core` (TypeScript strict, vitest, fast-check). Root scripts: test, typecheck,
validate:data. Tabs placeholder: Week, Shopping, Recipes, Pantry, Profile. `.gitignore` covers
.env, node_modules, .expo. No UI library beyond what Expo ships.

Done when: `npm test -w @sazra/core` runs one passing sample test, `npm run typecheck` passes,
and `npx expo start` opens the five empty tabs on your phone or emulator.

```
/model opus
Ticket S1.1. Read the S1.1 section of docs/day-01.md and docs/architecture.md (folder layout and
stack only). Plan first, show me the plan in under 15 lines, wait for my OK, then build it.
Use the latest stable Expo SDK via create-expo-app with the tabs template, then trim it to the five
tabs. Do not add libraries beyond: expo-router, zustand, @react-native-async-storage/async-storage,
i18next, react-i18next, @supabase/supabase-js, vitest, fast-check, zod.
Done when the three checks in the done-criteria pass. Then update docs/PROGRESS.md and commit.
```

## S1.2 Money and units (Sonnet)

Build in packages/core/src: `money.ts` (type Tetri = number, assertTetri safe integer,
parseGelInput("240") = 24000, parseGelInput("4.2") = 420, reject more than 2 decimals,
negative, empty; formatGel(24000, 'ka') = "240,00 ₾" (comma decimal, space as thousands
separator), formatGel(24000, 'en') = "₾240.00"; add, multiply by integer, sum. No floats anywhere in arithmetic.) and `units.ts`
(base units g, ml, pcs; kg->g, L->ml; ingredient-specific factor for ml<->g; throws
INVALID_UNIT_CONVERSION when no factor exists).

Acceptance tests:
- AT-05: user enters exactly 240 GEL, stored value is 24000 tetri, never changed by rounding.
- Property test: for random integer tetri a, b: add(a,b) - b === a; sum of a list equals reduce.
- Property test: parseGelInput(formatPlain(x)) === x for any non-negative safe integer x.
- 1.5 kg converts to 1500 g; 250 ml milk to g only with a defined factor, otherwise throws.

Done when: these tests pass and `npm run typecheck` is clean.

```
/clear
/model sonnet
Ticket S1.2. Read the S1.2 section of docs/day-01.md. Work only in packages/core/src/money.ts,
packages/core/src/units.ts and their test files. Write the listed tests first, then the code.
Run only: npm test -w @sazra/core -- money units
Done when they pass and typecheck is clean. Update docs/PROGRESS.md, commit, stop.
```

## S1.3 Catalog types and Supabase schema (Sonnet)

Build: `packages/core/src/types.ts` for City, Retailer, Branch, Ingredient, IngredientAlias, Sku,
Offer, PriceStatus, matching the data model table in docs/architecture.md. SQL migration in
`supabase/migrations/0001_catalog.sql` with those tables, foreign keys, CHECK price_tetri > 0,
CHECK country_code = 'GE', unique (ingredient_id, locale, normalized) on aliases, offer history
(state column, no UPDATE of price values), and RLS enabled with public SELECT only.
`supabase/seed.sql`: Tbilisi, one retailer you choose, one branch, channel IN_STORE.

Done when: you paste the migration and seed into the Supabase SQL editor and they run without
error, and the core types compile.

```
/clear
/model sonnet
Ticket S1.3. Read the S1.3 section of docs/day-01.md and the "Data model" section of
docs/architecture.md. Create packages/core/src/types.ts, supabase/migrations/0001_catalog.sql and
supabase/seed.sql. Retailer for the seed: <write your branch, e.g. "Nikora, Vazha-Pshavela branch">.
Keep SQL plain Postgres. Do not create tables outside the data model list.
Run: npm run typecheck. Then update docs/PROGRESS.md, commit, stop.
```

## End of day

- Run `/usage` and write the weekly % in PROGRESS.md. Compute the average per ticket.
- Calibration rule: if the average ticket cost you more than 2.5% of the weekly limit, apply the
  cut lines from Day 2 onward (each day lists them).
- Manual task for this evening (no tokens): pick the branch where you will collect prices and
  download the price template from Day 2.
