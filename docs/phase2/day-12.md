# Day 12: The price book

Goal: every active SKU has a price at Nikora, Carrefour, Ori Nabiji and SPAR from the best available
source, totals show a range when estimates are involved, and the app says where each price comes from.

Claude Code budget: target 7%, stop at 9%. API usage: about $0.05 (free monthly credit).

## S12.1 Price source hierarchy in core (claude-opus-5-5, High)

This changes how every basket is priced, so it runs on Opus.

Build packages/core/src/pricing/source.ts:
- selectOffer(offers, skuId, retailerId, now, policy) returns the winning offer by the hierarchy in
  docs/phase2/architecture-ai.md: user_report, retailer_file, ai_anchor, ai_estimate, none.
- Status by source and age (policy injectable, never read the clock in core).
- Offers may carry price_low_tetri and price_high_tetri. Basket pricing carries the range through:
  priceBasket returns knownSubtotalTetri, completeTotalTetri (null when any mandatory line is unknown)
  and estimateRange { lowTetri, highTetri } when any line is a range.
- Whole-pack math, null-never-zero and retailer isolation stay exactly as they are.

Tests (write first):
- T1 a user_report with 2+ reports from different devices in 14 days beats a retailer_file price.
- T2 a single report does not win.
- T3 an ai_anchor older than 35 days is not eligible; the ai_estimate is used instead.
- T4 an ai_estimate line produces a range in the basket total; a real line does not widen it.
- T5 no offer at all gives UNKNOWN, a null line and completeTotalTetri null.
- T6 two packs of a ranged SKU double both ends of the range.
- T7 an offer for another retailer is never used.
- T8 existing basket and pack tests still pass unchanged.

Run /clear, set claude-opus-5-5 with High effort, then paste:

```
Ticket S12.1. Read the S12.1 section of docs/phase2/day-12.md and the "Price source hierarchy" section of
docs/phase2/architecture-ai.md. Read packages/core/src/pricing/ (status.ts, basket.ts, packs.ts) and
types.ts. Plan in under 10 lines, then write T1–T7 first. Do not change packs.ts. Keep the existing
priceBasket signature backward compatible; add fields, do not rename them.
Run only: npm test -w @sazra/core -- source basket packs status
Done when all pass and npm run typecheck is clean. Update docs/PROGRESS.md, commit, stop.
```

## S12.2 Price book generator (claude-sonnet-5-5, Medium)

Build scripts/ai/price-book.ts:
- For each retailer in data/retailers.csv and each active SKU without a retailer_file or user_report
  price at that chain, group 25 SKUs per request by category and send one batch to claude-haiku-5-5
  with prompt P2.
- Validate with the P2 schema and the code rules under P2 in docs/phase2/ai-prompts.md. Invalid rows go to
  data/ai-runs/<runId>/quarantine.jsonl.
- Import valid rows as offers with source ai_estimate, observed_at = run date, plus low and high.
- Calibration: before skipping them, also estimate 60 SKUs that do have a retailer_file price, compare,
  and write median and 90th percentile absolute % error to data/ai-runs/<runId>/calibration.md.

Run /clear, set claude-sonnet-5-5 with Medium effort, then paste:

```
Ticket S12.2. Read the S12.2 section of docs/phase2/day-12.md and prompt P2 in docs/phase2/ai-prompts.md.
Use scripts/ai/lib/client.ts, the _shared schemas and importRules; do not duplicate them. Create
data/retailers.csv with Nikora, Carrefour, Ori Nabiji, SPAR and the retailer-file chain if missing.
Run: npm run ai:prices -- --retailer nikora --limit 50. Show me counts, calibration and cost.
Update docs/PROGRESS.md, commit, stop.
```

Then run all retailers yourself: `npm run ai:prices`. Read the calibration report. If the median error is
above 30%, tell me before trusting the estimates; we tighten P2 or turn on the optional anchors.

## S12.3 Source labels in the app (claude-sonnet-5-5, Medium)

Build: every grocery line shows a small source chip: "მაღაზიის ფასი" (store price list),
"მყიდველებისგან" (from shoppers), "ონლაინ შემოწმებული <date>" (checked online), "AI შეფასება"
(AI estimate). Totals that contain estimates show the range "≈ 140–175 ₾". Tapping a chip opens a short
sheet explaining the source, the date and the range. The week summary card shows the share of the basket
that comes from real prices.

Run /clear, set claude-sonnet-5-5 with Medium effort, then paste:

```
Ticket S12.3. Read the S12.3 section of docs/phase2/day-12.md. Read the exports of
packages/core/src/pricing/source.ts and basket.ts. Work only in apps/mobile/src/features/shopping/,
apps/mobile/src/features/plan/ and the i18n files. Use src/ui components. Every chip has text, not only
color. Run npm run typecheck. Update docs/PROGRESS.md, commit, stop.
```

## Optional: price anchors with web search (off by default)

Only if calibration is poor. scripts/ai/price-anchor.ts checks about 40 staples once a month with prompt
P3 (claude-haiku-5-5, web search, max 2 searches each), imports found prices as ai_anchor offers with the
page URL, and stops at 50 searches per run. Usage is about $0.50 a month from the free credit.

## End of day

/usage, log it, push. Generate a plan and check that every line has a source chip.
