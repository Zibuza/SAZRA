# Sazra Phase 2: smart, useful, and free to run

{{SUBTITLE}}

## Where Sazra stands

After the first build, Sazra has a production-grade planning engine (meal-prep spans, leftovers, three
plan options, whole-pack pricing, strict allergy gates, swap and undo), full onboarding, a week view,
an offline shopping list with planned, current and paid amounts, and a pantry. What it lacks is data:
30 recipes with unchecked portions, about 70 ingredients, hand-typed prices for one branch, and no idea
whether a plan actually feeds anyone. Phase 2 fixes that in eight working days, with no new spending.

## What it costs: nothing new

| Item | Cash cost | Why |
|---|---|---|
| Claude API | $0 | Your Max plan includes $100 of API credit each month. Phase 2 uses about $4 once, then cents. |
| Database and server functions | $0 | Supabase Free plan |
| Nutrition data | $0 | USDA FoodData Central is public domain |
| Android test builds | $0 | EAS Free monthly builds, or a local build |
| Paid price feeds, scraping tools, subscriptions | none | Not used |

The Console account has no card, so API calls simply stop if the monthly credit ever runs out. The
in-app budget guard stops at $10 a month, well before that. The only future cost is the one-time Google
Play developer fee at public release.

Free-tier limits to know: the monthly API credit does not roll over; a Supabase Free project pauses after
a week of low activity (data is kept, you resume it from the dashboard, and the app uses its cached
catalog meanwhile); EAS Free builds have a monthly quota.

## Decisions and why

| Option | Decision | Reason |
|---|---|---|
| Paid price API | No | Monthly cost too high for a test startup |
| Scraping supermarket websites | No | Breaks whenever a site changes, can be blocked, and the spec rules out unapproved data use |
| Asking the AI for prices on every plan | No | Slow, inconsistent between users, and the model has no live shelf data |
| AI price book in monthly batches | Yes | Free under the credit, consistent, labelled as estimates, replaced by better data when it exists |
| Real retailer file (2,891 products) | Yes, with permission | Real prices and pack sizes for packaged goods at one chain |
| Shopper price reports | Yes, opt-in | The only free source that tracks real prices over time |
| AI-drafted recipes, human-published | Yes | Fast catalog growth without unreviewed food-safety steps reaching users |
| Nutrition from USDA, computed by code | Yes | Real numbers, free, no model guesses about calories |
| AI deciding allergens, calories or plans | Never | The engine stays the single source of truth for safety, money and portions |
| In-app dish requests | Later | Needs moderation and review capacity; not needed for the test |

## Recipes that actually feed people

Every ingredient gets nutrition values per 100 g from USDA FoodData Central, or from a product label for
Georgian foods USDA does not list. Code, not AI, computes per-serving energy, protein, salt and
vegetables for every recipe. Missing data is shown as unknown, never as zero.

| Meal | A recipe can fill this slot only if one adult serving is | Guides shown in review |
|---|---|---|
| Breakfast | 250–750 kcal | protein ≥ 8 g, salt ≤ 2 g |
| Lunch | 400–950 kcal | protein ≥ 15 g, salt ≤ 2 g |
| Dinner | 400–950 kcal | protein ≥ 15 g, salt ≤ 2 g |

The recipe factory sends back any AI draft whose portion misses its band, with the computed numbers, for
one correction. The planner then aims each day near the usual amount for the meals chosen (based on a
general adult reference of 2,000 kcal and 50 g protein a day, salt under 5 g, at least 400 g of
vegetables and fruit), and says so when the catalog cannot. These are general guides shown with "≈",
never personal or medical targets, and never for children.

## Architecture

{{DIAGRAM}}

The phone app reads the catalog, prices and nutrition from Supabase and keeps a local copy for offline
use. Plan generation runs on the phone with no AI call. One Edge Function, ai-gateway, is the only route
from the app to Claude, used for search the app cannot parse itself and for anonymous price reports.
Batch jobs on your PC match nutrition, map products, build the monthly price book and draft recipes
through the Batch API. Every model answer passes schema validation before it is stored, every call is
logged with its cost, and one switch turns all AI off without breaking the app.

## Where a price comes from

| Rank | Source | Shown as |
|---|---|---|
| 1 | Two or more shopper reports in 14 days | From shoppers |
| 2 | Imported retailer price file | Store price list |
| 3 | Price seen online by the optional anchor check | Checked online, with date |
| 4 | AI baseline estimate with a range | AI estimate |
| 5 | Nothing | Price unknown (never ₾0) |

Totals that include estimates show a range, for example "≈ 140–175 ₾".

## The eight days

| Day | Goal | Tickets | Your manual work | Claude Code target / stop |
|---|---|---|---|---|
| 9 | AI backend: Supabase live, ai-gateway, batch client | S9.1–S9.3 | Claim API credit, keys, Supabase CLI | 7% / 9% |
| 10 | 200 ingredients with USDA nutrition, recipe nutrition audit | S10.1–S10.3 | Download USDA files, label values for Georgian foods | 7% / 9% |
| 11 | 2,891 retailer products mapped | S11.1–S11.3 | Product review | 6% / 8% |
| 12 | Price book with sources and ranges | S12.1–S12.3 | Read the calibration report | 7% / 9% |
| 13 | Recipe factory with nutrition gates | S13.1–S13.2 | Review and publish recipes | 6% / 8% |
| 14 | Nutrition-aware planner and display | S14.1–S14.2 | Check three household plans | 7% / 9% |
| 15 | Offline-first search, shopper prices | S15.1–S15.2 | Test searches on the phone | 7% / 9% |
| 16 | UI finish, privacy, APK, real-world tests | S16.1–S16.4 | Shop and cook with the app | 7% / 9% |

Percentages are of the weekly Claude Code limit on the Max plan; the eight days span a weekly reset.
Opus 5.5 runs only where safety, money or the planner's core changes (S9.2, S12.1, S14.1); everything
else uses Sonnet 5.5.

## How to run each ticket

1. Read the ticket in the day file (no tokens).
2. In Claude Code run /clear, then set the model and effort the ticket names.
3. Paste only the text inside the ticket's box.
4. When it finishes, check its "done when" yourself: run the app or the command it gives you.
5. Two failed fixes in a row: stop, /clear, and use the debug prompt with the exact error.
6. End of day: /usage into docs/PROGRESS.md, then git push.

Commands that touch your accounts (Supabase deploy, secrets, EAS build) are always run by you in Git
Bash. Claude Code prints them; it never holds your keys.

## Two traps to avoid

The API key must be named SAZRA_ANTHROPIC_KEY. If it is ever named ANTHROPIC_API_KEY in your shell,
Claude Code tries to bill the API account instead of your Max plan.

Haiku 5.5 prices rise five times for prompts over 100,000 tokens. Every prompt in this plan stays far
below that; do not paste the whole catalog into a single request.

## Risks

| Risk | What the plan does |
|---|---|
| Portions too small or too large | Code-computed nutrition, slot bands as a hard planner rule, AI retry on miss, review flags, kitchen test |
| Wrong calorie values | Values only from USDA or labels; Georgian equivalents marked approximate; missing data stays unknown |
| AI price estimates far off | Calibration against real retailer prices; ranges; shopper reports override; optional anchors |
| AI recipe has a wrong or unsafe step | Drafts stay DRAFT; flags for missing doneness cues; only a person publishes |
| Wrong product mapped to an ingredient | Rules first, AI only for ambiguous rows, confidence threshold, human review |
| Unexpected costs | No card on the API account, $10 in-app budget guard, cost log, kill switch, free tiers only |
| Personal data sent to AI | Household profile never leaves the phone; a test fails the build if it does |
| Retailer objects to price display | Written permission before importing any retailer file |

## Files in this pack

- This roadmap (PDF, shareable)
- Day 9 to Day 16 packets (PDF)
- AI prompt library (PDF): the runtime prompts with their output schemas
- sazra-phase2-docs.zip: docs/phase2/ for the repo, including the CLAUDE.md addendum
