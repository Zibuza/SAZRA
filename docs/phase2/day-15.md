# Day 15: Smart search and shopper prices

Goal: users can search in plain Georgian ("სწრაფი ვახშამი ქათმით, თხილის გარეშე") and cook from what is
in their pantry, mostly offline and free; and paid prices entered while shopping can improve the price
book over time, anonymously and only with consent.

Claude Code budget: target 7%, stop at 9%. API usage: about $0.0003 per search that needs the fallback.

## S15.1 Offline-first search with AI fallback (claude-sonnet-5-5, High)

Build:
- packages/core/src/recipes/queryParse.ts: a deterministic parser for Georgian, English and Russian
  queries. Ingredient names through searchIngredients (aliases); "X-ის გარეშე" / "without X" / "без X"
  as exclusions; meal words (საუზმე, სადილი, ვახშამი and equivalents) as slots; "სწრაფი" / "quick" as
  30 minutes; "ვეგეტარიანული" and equivalents as diet. Returns the filter and the share of words it
  understood.
- packages/core/src/recipes/searchRank.ts: ranks catalog recipes for a filter using evaluateRecipe with
  the household's own constraints, then include-ingredient matches, pantry overlap, time and nutrition fit.
- ai-gateway route "search": called only when the parser understood less than 60% of the words and the
  device is online. Uses prompt P5, maps names to ids in code, returns the filter. Never receives the
  household profile.
- "Cook from my pantry": a button on the Recipes tab that ranks recipes by confirmed pantry coverage,
  no model call.
- Recipes tab: search bar "რისი მომზადება გინდა?", results, a one-line note that some searches are
  processed by an AI service. Any gateway error falls back to the parser result.

Tests: 15 parser cases in Georgian, English and Russian; ranking respects allergens even when the query
asks for the allergen; the fallback is not called when the parser understood the query.

Run /clear, set claude-sonnet-5-5 with High effort, then paste:

```
Ticket S15.1. Read the S15.1 section of docs/phase2/day-15.md and prompt P5 in docs/phase2/ai-prompts.md.
Read the exports of packages/core/src/text.ts, suitability/evaluate.ts, planner/pantry.ts and nutrition/.
Write the parser and ranking tests first (run only: npm test -w @sazra/core -- queryParse searchRank).
Then the gateway route and the Recipes tab UI. The household profile must never be in a request body to
the gateway. Run npm run typecheck. Give me the deploy command. Update docs/PROGRESS.md, commit, stop.
```

Deploy yourself: `npx supabase functions deploy ai-gateway`. Try ten searches on your phone, half in
Georgian. Check in ai_call_log how many needed the fallback.

## S15.2 Anonymous price reports (claude-sonnet-5-5, Medium)

Build:
- One-time question in shopping mode the first time a user enters a paid price: "გააზიარეთ ფასები
  ანონიმურად, რომ შეფასებები გაუმჯობესდეს?" (Share prices anonymously to improve estimates?). Default off.
  A toggle in Profile changes it later.
- ai-gateway route "report": { skuId, retailerId, paidTetri, packCount, deviceHash }. No user id, no
  location beyond the chosen chain. Reports outside 0.33× to 3× of the current offer are stored but
  flagged and ignored.
- packages/core/src/pricing/reports.ts and scripts/aggregate-reports.ts: median per SKU and chain over
  14 days when there are 2 or more unflagged reports from different devices; writes user_report offers.

Tests: one report does not create an offer; two from the same device do not either; two from different
devices create one at the median; an outlier is ignored.

Run /clear, set claude-sonnet-5-5 with Medium effort, then paste:

```
Ticket S15.2. Read the S15.2 section of docs/phase2/day-15.md. Put the aggregation rule in
packages/core/src/pricing/reports.ts with tests first (run only: npm test -w @sazra/core -- reports).
Then the gateway route, the script and the shopping-mode question. No personal data in the report body.
Run npm run typecheck. Give me the deploy command. Update docs/PROGRESS.md, commit, stop.
```

## Cut line

S15.2 can ship without the Profile toggle (first-time question only).

## End of day

/usage, log it, push.
