# Sazra (MVP-0)

Android-first meal planner for Georgia. Builds a weekly plan, prices the real
supermarket basket in whole packs, and keeps a shopping list. 8-day MVP build.

## Stack
- apps/mobile: Expo (React Native), TypeScript strict, Expo Router, zustand + AsyncStorage, i18next (ka default, en)
- packages/core: pure TypeScript domain engine, no React, no network. vitest + fast-check
- supabase/: Postgres migrations and seed. Catalog is read-only public data (RLS: select only)
- data/: seed CSV/JSON (ingredients, skus, prices, recipes). scripts/: import and validation

## How to work in this repo
- Read only the files the prompt names. Do not explore the whole repo or read docs/ unless asked.
- One session = one ticket from docs/day-XX.md. Stop when its done-criteria pass.
- Write or update tests first, then code. Run only the test file you touched:
  `npm test -w @sazra/core -- <name>`. Full suite only when the prompt says so.
- Keep files under ~200 lines. Split by feature, not by layer.
- No new dependency without asking me first, in one line, with the reason.
- If a fix fails twice, stop and write what you tried and the exact error. Do not try a third approach.
- At the end: append max 5 lines to docs/PROGRESS.md (ticket, files, tests, open issues), then commit
  with message "<ticket-id> <short summary>".

## Invariants (never break)
- Money is integer tetri (number, safe integer). Never floats. Format only at the UI edge.
- A missing price is null, never 0. Totals with a missing mandatory line: completeTotal = null,
  knownSubtotal shown with a "partial" label.
- Buy whole packs: packs = ceil(needed / packSize). Cost the full pack.
- Allergy and hard exclusions are absolute. Unknown allergen status is unsafe in strict mode.
  Check compound ingredients, sauces, garnishes and substitutes.
- Planned estimate (frozen at save), current estimate (latest prices) and actual paid are three
  separate numbers. Never merge them, never overwrite the planned one.
- Saved plan revisions are immutable. Edits create a new revision.
- Pantry only offsets demand when its quantity is confirmed and not expired.
- No AI-generated food-safety steps or allergen claims in code paths. Recipes are data, reviewed by a human.
- Never call a price "live". Show observed_at.

## Commands
- `npm test -w @sazra/core` core tests
- `npm run typecheck` all workspaces
- `npx expo start` (in apps/mobile) run the app
- `npm run validate:data` validate seed data and recipes

## Docs (read only when a prompt points to them)
- docs/architecture.md: modules, data model, decisions
- docs/day-01.md ... docs/day-08.md: tickets and acceptance tests
- docs/PROGRESS.md: what is done, open issues
