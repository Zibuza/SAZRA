# Day 8: Trust states, accessibility and the test build

Goal: every failure has an honest message and a next action, the app is usable with large
Georgian text, and friends can install a test APK.

Token budget: target 7% of weekly, stop at 9%. The rest of the day is your testing.
Spec references: sections 9.1, 15, 16, 17.3 and screen 32 (original pages 14-15, 24-29).

## S8.1 Error and trust states (Sonnet)

Screen 32 states, each with a specific next action: no branch selected; prices older than 72 h
(banner, totals labelled estimated); NO_SAFE_FEASIBLE_PLAN (list which constraints block, offer
to edit them, never relax them silently); BUDGET_NOT_FEASIBLE (show the cheapest found total and
choices: raise budget, fewer meals, allow repeats); offline (cached data with its age); SKU with
unknown allergens in strict mode; missing product price. Also the About screen: "Independent app,
not affiliated with any retailer", "Prices are observed manually and may differ at checkout",
and the allergy notice: check the package label and cross-contact information yourself; filters
reduce risk but do not guarantee safety.

Acceptance tests: AT-49 (offline: cached list works, the time stays old, no "synced" message);
AT-50 and AT-51 messages appear with their actions; the allergy notice cannot be dismissed with a
generic continue.

```
/clear
/model sonnet
Ticket S8.1. Read the S8.1 section of docs/day-08.md. Use src/ui ErrorState and EmptyState.
Read only the screens you change, src/ui and the core codes list. Add ka and en strings.
Run: npm run typecheck. Update docs/PROGRESS.md, commit, stop.
```

## S8.2 Accessibility and Georgian layout pass (Sonnet)

Claude checks the code, not screenshots: every touchable has an accessibilityLabel in the
current language, prices and statuses read as words for screen readers ("4 lari 75 tetri,
observed 22 November"), no status relies on colour alone, text scales with system font size, and
long Georgian strings wrap instead of truncating money values.

Acceptance test AT-63: with system font at the largest size on a compact screen, no price is cut
off and no action is off-screen (you check this on the device).

```
/clear
/model sonnet
Ticket S8.2. Read the S8.2 section of docs/day-08.md. Search apps/mobile for Pressable,
TouchableOpacity and Text that shows money or status, and fix what fails the rules. Report the
list of files changed, in under 15 lines. Run: npm run typecheck. Update docs/PROGRESS.md,
commit, stop.
```

## S8.3 Full test run and the APK (Sonnet, mostly manual)

Run the whole core suite once. Then configure EAS for an Android preview build (APK, internal
distribution).

```
/clear
/model sonnet
Ticket S8.3. Run npm test (all workspaces) and npm run typecheck. If anything fails, list the
failures in under 10 lines and stop without fixing. If all pass, create eas.json with an Android
"preview" profile that builds an APK for internal distribution, and tell me the exact commands to
run. Update docs/PROGRESS.md, commit, stop.
```

Manual: run `eas build -p android --profile preview`, install the APK on your phone and two other
phones, and run the smoke checklist below.

Smoke checklist: onboarding in Georgian; a walnut allergy household gets no walnut dish; no oven
gets no oven dish; a plan with a missing price says partial; swap and undo; offline shopping;
reprice after editing one price in Supabase; delete all data.

## S8.4 Bug bash (Sonnet, one session per bug)

Take up to four bugs from the smoke test, in order of severity (allergy and money bugs first).
One fresh session per bug, two-strike rule, then the README.

```
/clear
/model sonnet
Bug: <one sentence: what I did, what I expected, what happened>.
Likely files: <1-3 paths if you know them>.
Reproduce it with a failing test first if it is in core. Fix it with the smallest change.
If your first two attempts fail, stop and tell me what you learned. Update docs/PROGRESS.md, commit.
```

Final prompt of the build:

```
/clear
/model sonnet
Write README.md from CLAUDE.md, docs/architecture.md and docs/PROGRESS.md: what the app does,
how to run it, how to import prices, known limits, and the deferred list. Under 120 lines. Commit.
```

## What this build is not

It is a test build for people you know. Before any public release the spec requires: a review of
the Georgian personal data protection law with counsel, authorized price data sources, recipe
editorial review by a competent editor, the admin console, accounts and server-side security, and
the remaining acceptance tests (spec 16). See the roadmap for the order.
