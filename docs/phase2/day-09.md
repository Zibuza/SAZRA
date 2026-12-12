# Day 9: AI backend foundation

Goal: Supabase is live with the catalog, the app reads from it with an offline fallback, and a secured
Edge Function can call Claude Haiku 5.5 with validated output, cost logging, a budget guard and a
kill switch. Batch scripts can reach the API from your PC.

Claude Code budget: target 7% of the weekly limit, stop at 9%. Cash cost: $0.
Read first: docs/phase2/architecture-ai.md (principles, components, data model).

## Before you start (manual, no tokens, about 45 min)

1. Claim the API credit included in your Max plan: on claude.ai go to Settings > Billing > API credits >
   Link organization, and create a new Console organization named Sazra. You can link only one
   organization and cannot change it later, so use this one for Sazra. Do not add a card in the Console:
   without one, API calls stop when the monthly credit is used, so there is never a bill. Then in the
   Console (platform.claude.com) create an API key named sazra-dev.
2. Add the key to C:\dev\sazra\.env as `SAZRA_ANTHROPIC_KEY=sk-ant-...`. Never use the name
   ANTHROPIC_API_KEY: Claude Code would start billing your API credit instead of your Max plan. Then run
   `echo $ANTHROPIC_API_KEY` in Git Bash and confirm it is still blank.
3. If you have not created the Supabase project yet, create it on the Free plan now (region: Frankfurt,
   closest to Tbilisi).
   Add to .env: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
4. In Git Bash, in C:\dev\sazra: `npm i -D supabase`, then `npx supabase login`, then
   `npx supabase link --project-ref <your project ref>` (the ref is in the project URL).
5. Copy the docs/phase2 folder from this pack into C:\dev\sazra\docs\, paste
   docs/phase2/CLAUDE-addendum.md at the bottom of CLAUDE.md, and commit:
   `git add -A && git commit -m "phase 2 plan"`.
6. Open Claude Code, run /usage and write the weekly % in docs/PROGRESS.md under a "Phase 2" heading.

## S9.1 Supabase live and catalog sync (claude-sonnet-5-5, Medium)

Build:
- Apply supabase/migrations/0001_catalog.sql and seed with `npx supabase db push`.
- New migration 0002_ai.sql with the tables and columns from the "Data model additions" table in
  docs/phase2/architecture-ai.md, RLS on every table, anon key read-only on catalog tables.
- scripts/sync-catalog.ts: upserts ingredients, aliases, SKUs, PUBLISHED recipes and current prices
  (as offers with source manual_observation) from data/ into Supabase using the service role key from .env.
- apps/mobile/src/data/catalog.ts: fetch from Supabase first; on error or offline, use the cached copy,
  then the bundled local data. Keep fetched_at and show cache age where the app already shows it.

Done when: `npx supabase db push` succeeds, `npm run sync:catalog` prints row counts that match data/,
and the app generates the same plan as before with network on, and still works in airplane mode.

Run /clear, set claude-sonnet-5-5 with Medium effort, then paste:

```
Ticket S9.1. Read the S9.1 section of docs/phase2/day-09.md and the "Data model additions" section of
docs/phase2/architecture-ai.md. Work in supabase/migrations/, scripts/sync-catalog.ts,
apps/mobile/src/data/catalog.ts and package.json scripts only. The Supabase CLI is installed and linked.
Read keys from .env with dotenv; never print key values. Add "sync:catalog" to root scripts.
Run: npx supabase db push, then npm run sync:catalog, then npm run typecheck.
Show me the sync row counts. Update docs/PROGRESS.md, commit, stop.
```

## S9.2 ai-gateway Edge Function (claude-opus-5-5, High)

Build:
- supabase/functions/deno.json with an import map: "zod" → "npm:zod@3".
- supabase/functions/_shared/: cost.ts (price table for claude-haiku-5-5 and claude-sonnet-5-5,
  sync and batch rates, web search per call; returns micro-USD), budget.ts (decide allow/deny from
  ai_config and month-to-date ai_call_log; default monthly budget $10), schemas.ts (zod schemas for the
  active prompts P1, P2, P4, P5, P7 in docs/phase2/ai-prompts.md), retry.ts (builds the one-retry message from zod errors),
  anthropic.ts (fetch to the Messages API with x-api-key from SAZRA_ANTHROPIC_KEY, forced single tool
  call whose input_schema is the zod schema as JSON Schema, prompt caching on the system block,
  one retry on validation failure, logs every call to ai_call_log).
- supabase/functions/_shared/prompts/: copy P1, P2, P4, P5, P7 from docs/phase2/ai-prompts.md, one .md each.
- supabase/functions/ai-gateway/index.ts: POST only, body { route, deviceHash, ... }. Today only route
  "ping" (asks Haiku to return { ok: true } through the tool). Checks ai_enabled, monthly budget and the
  per-device hourly limit before calling. Returns { ok, data } or { ok: false, code }.
- Unit tests for cost.ts, budget.ts and retry.ts in packages/core/test/ai-shared.test.ts importing from
  ../../../supabase/functions/_shared/.

Done when: the unit tests pass; `npx supabase secrets set SAZRA_ANTHROPIC_KEY=...` and
`npx supabase functions deploy ai-gateway` succeed; a curl to the function with route "ping" returns
ok; one row appears in ai_call_log with tokens and cost; setting ai_enabled to false makes the same curl
return { ok: false, code: "AI_DISABLED" }.

Run /clear, set claude-opus-5-5 with High effort, then paste:

```
Ticket S9.2. Read the S9.2 section of docs/phase2/day-09.md, docs/phase2/architecture-ai.md
(Principles, Components, Data model) and docs/phase2/ai-prompts.md (schemas only, skim the prompts).
Plan in under 12 lines, wait for my OK, then build. Shared code imports zod as "zod" and must run in
both Deno and Node. If Deno cannot resolve an import from supabase/functions/_shared, stop and tell me;
do not work around it with copies. Write the unit tests first.
Run only: npm test -w @sazra/core -- ai-shared
Then give me the exact deploy, secret and curl commands to run myself. Update docs/PROGRESS.md, commit, stop.
```

You run the deploy, secret and curl commands yourself in Git Bash. Paste the curl output back to me.

## S9.3 Node batch client and smoke test (claude-sonnet-5-5, Medium)

Build:
- scripts/ai/lib/client.ts: reads SAZRA_ANTHROPIC_KEY from .env, uses @anthropic-ai/sdk (ask before
  adding it), and exposes runSync(), createBatch(requests), waitForBatch(id) (polls every 30 s,
  resumable from data/ai-runs/<runId>/batch.json), getResults(id). Each result is validated with the
  schemas from supabase/functions/_shared/schemas.ts; failures collected for one retry round.
- Every call or batch result is logged to ai_call_log via the service role, with cost from cost.ts.
- data/ai-runs/ is git-ignored. Results are written as JSONL there.
- `npm run ai:smoke`: a 2-request batch to claude-haiku-5-5 using the ping schema; prints status,
  tokens and cost.

Done when: `npm run ai:smoke` prints two valid results and a total cost under $0.01.

Run /clear, set claude-sonnet-5-5 with Medium effort, then paste:

```
Ticket S9.3. Read the S9.3 section of docs/phase2/day-09.md. Reuse supabase/functions/_shared/
(cost.ts, schemas.ts, retry.ts); do not duplicate them. Work only in scripts/ai/, .gitignore and
package.json scripts. Ask me before adding @anthropic-ai/sdk. Never print key values.
Run: npm run ai:smoke and show me the output. Update docs/PROGRESS.md, commit, stop.
```

## Cut line

If S9.2 runs long, ship route "ping" without the per-device rate limit and add it on Day 13 before the
first user-facing route goes live. Do not skip the budget guard or the kill switch.

## End of day

/usage, log it. Push: `git push origin master`.
