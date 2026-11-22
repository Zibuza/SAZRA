# Progress log

Claude appends max 5 lines per ticket. You add the /usage weekly % before and after each ticket.

| Ticket | Date | Weekly % before | Weekly % after | Cost | Notes |
|---|---|---|---|---|---|
| start | | | | | |

## Ticket notes

<!-- Claude appends below: ticket id, files changed, tests passing, open issues -->
S1.2 | files: packages/core/src/money.ts, packages/core/src/units.ts, packages/core/test/money.test.ts, packages/core/test/units.test.ts
Tests: 36 passing (money 27, units 9). Typecheck clean. No open issues.
S1.3 | files: packages/core/src/types.ts, supabase/migrations/0001_catalog.sql, supabase/seed.sql
Typecheck clean. Seed: Tbilisi / Nikora / Vazha-Pshavela branch. Apply migration+seed in Supabase SQL editor manually.
