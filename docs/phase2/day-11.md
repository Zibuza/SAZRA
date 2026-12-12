# Day 11: Real products from the retailer file

Goal: the 2,891 food products from the retailer file become SKUs linked to canonical ingredients, with
real pack sizes and real prices for that chain. Rules handle most rows for free; the model handles the
rest; you approve what is uncertain.

Claude Code budget: target 6%, stop at 8%. API usage: under $0.05 (free monthly credit).

## Before you start (manual, 10 min)

1. Confirm you are allowed to use the retailer file's prices in an app other people use (see "Retailer
   file" in docs/phase2/architecture-ai.md).
2. Copy Sazra_Food_Products.xlsx into C:\dev\sazra\data\retail\ and note the chain name and the date the
   prices were exported.

## S11.1 Rule-based mapper and pack parser (claude-sonnet-5-5, Medium)

Build:
- packages/core/src/pricing/packParse.ts: reads pack size from names like "500 გრ", "1კგ", "0.5ლ",
  "10 ც", "x 24ც/ყ" (a case of 24: price is for the case, flag it), returns { amount, unit, isMultipack }.
- scripts/retail/rule-map.ts: matches products to ingredients without AI, using the aliases in
  data/aliases.csv against the Georgian and English product names, restricted by the retailer's D3
  category (for example "მარცვლეული და ბურღულეული" can only map to grain or legume ingredients).
  A row is placed only when exactly one ingredient matches; ambiguous rows go to the AI step.
- Output: data/retail/<chain>-rule-mapped.csv and data/retail/<chain>-for-ai.csv, plus a count summary.

Tests: 12 pack-parse cases from real product names in the file; a product matching two ingredients is
not placed; a sweets category never maps to a vegetable.

Run /clear, set claude-sonnet-5-5 with Medium effort, then paste:

```
Ticket S11.1. Read the S11.1 section of docs/phase2/day-11.md. Read 20 sample rows of
data/retail/Sazra_Food_Products.xlsx and the header plus 10 rows of data/aliases.csv; do not load whole
files into the conversation. Write the tests first (run only: npm test -w @sazra/core -- pack-parse
rule-map). Put the category-to-group allow list in a small config file, not in code.
Run: npm run retail:rules. Show me placed, ambiguous and unmatched counts.
Update docs/PROGRESS.md, commit, stop.
```

## S11.2 AI mapper for the remaining rows (claude-sonnet-5-5, Medium)

Build scripts/ai/map-products.ts:
- Input: data/retail/<chain>-for-ai.csv only.
- Batches of 50 to claude-haiku-5-5 with prompt P1; the ingredient list (id | ka | en | form) is the
  cached system block.
- Accept rule: confidence ≥ 0.85 and the ingredientId exists. Accepted rows join the rule-mapped file;
  the rest go to data/review/product-map-review.csv with the model's reason.
- When the parser found a pack size and the model returned a different one, keep the parser's value and
  flag the row for review.
- allergen_status is "known" only when isProcessed is false.

Run /clear, set claude-sonnet-5-5 with Medium effort, then paste:

```
Ticket S11.2. Read the S11.2 section of docs/phase2/day-11.md and prompt P1 in docs/phase2/ai-prompts.md.
Use scripts/ai/lib/client.ts and the _shared schemas, retry and cost helpers; do not duplicate them.
Add --limit and --dry-run flags.
Run: npm run ai:map -- --limit 100. Show me accepted, review and null counts and the cost.
Update docs/PROGRESS.md, commit, stop.
```

If the sample looks right (open a few rows of each output), run the rest yourself: `npm run ai:map`.
The batch can take up to an hour; the script can be stopped and resumed.

## S11.3 Review sheet and import (claude-sonnet-5-5, Medium)

Build:
- `npm run review:products`: turns data/review/product-map-review.csv into review/products.html, a
  sortable table with product name, suggested ingredient, pack size, price, confidence and reason, plus a
  "decision" column you fill in the CSV (accept, reject, or another ingredient id).
- `npm run import:retail -- --chain "<name>" --observed "<YYYY-MM-DD>"`: imports accepted rows as SKUs and
  as offers with source retailer_file through the existing import rules (quarantine, no overwrite of newer
  data), skips multipack cases unless a single-unit price can be derived, then syncs to Supabase.

Run /clear, set claude-sonnet-5-5 with Medium effort, then paste:

```
Ticket S11.3. Read the S11.3 section of docs/phase2/day-11.md. Reuse packages/core/src/pricing/importRules.ts
and scripts/sync-catalog.ts; do not reimplement validation. Work only in scripts/ and package.json.
Run: npm run review:products, then npm run import:retail -- --chain "<I will tell you>" --observed "<date>" --dry-run.
Show me the counts. Update docs/PROGRESS.md, commit, stop.
```

Manual (30–60 min): open review/products.html, decide the rows that matter (staples first), then run the
import without --dry-run.

## Cut line

Map only the categories you will use soon (grains, pasta, flour, oil, sugar, salt, spices, canned goods,
sauces, dairy, eggs). Leave coffee, tea and juice for later.

## End of day

/usage, log it, push. Generate a plan and check that packaged items now show the chain's real prices.
