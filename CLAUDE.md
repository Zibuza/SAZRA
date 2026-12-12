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
## Phase 2: AI and nutrition rules (paste this at the bottom of CLAUDE.md)

- The AI fills the database. The engine makes every decision. Plan generation, allergen and equipment
  gates, whole-pack math, budget checks and nutrition numbers never come from an AI model.
- AI code lives in three places only: supabase/functions/ (interactive calls), scripts/ai/ (batch jobs),
  supabase/functions/_shared/ (pure helpers and zod schemas used by both). Read docs/phase2/architecture-ai.md
  only when a prompt points to it.
- The API key is read from SAZRA_ANTHROPIC_KEY (local .env, Supabase secret). Never name it
  ANTHROPIC_API_KEY anywhere. Never import it from anything under apps/.
- Every model output is validated with zod before it is written anywhere. Invalid output gets one retry
  with the validation errors in the message, then goes to quarantine. Never write unvalidated AI output.
- AI never decides allergens or nutrition values. Allergens come from canonical ingredients. Nutrition
  values come only from data/nutrition.csv (USDA FoodData Central or a product label).
- Nutrition follows the money rule: a missing value is null, never 0. A recipe with any non-negligible
  ingredient lacking nutrition has nutrition null and cannot be published.
- AI prices are estimates: source "ai_estimate" or "ai_anchor", status ESTIMATED, never verified, never 0.
- Use the Message Batches API for anything a user is not waiting for. Keep every prompt under 100,000
  tokens. Put the long, fixed part of a prompt first and mark it for caching.
- Log every model call to ai_call_log: function, model, tokens, cost in micro-USD, status. Never log user
  text, only a hash.
- Check ai_config.ai_enabled and the monthly budget before every call. When AI is off, the app keeps
  working with the data it has.
- Runtime prompts live in supabase/functions/_shared/prompts/ as .md files copied from
  docs/phase2/ai-prompts.md. Change a prompt there, not inline in code.
- Models: claude-haiku-5-5 for mapping, nutrition matching, prices and search; claude-sonnet-5-5 for the
  recipe factory only. No new paid service or dependency without asking me first.
