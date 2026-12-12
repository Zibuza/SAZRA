# Day 16: Finish and release candidate

Goal: the outstanding UI work is done, every failure has an honest message, the privacy notice is
accurate, and there is an installable APK, tested in a real shop and a real kitchen.

Claude Code budget: target 7%, stop at 9%. Cash cost: $0.

## S16.1 UI polish (claude-sonnet-5-5, High)

Attach the Sazra logo and brand sheets to the Claude Code chat before pasting.

Run /clear, set claude-sonnet-5-5 with High effort, attach the images, then paste:

```
UI polish pass. I attached the Sazra logo and brand sheets for visual reference only; add no features.
1. Header spacing: safe area is applied twice on many screens. Apply it once in src/ui/Screen.tsx and
   remove extra SafeAreaView, paddingTop and marginTop on screen containers across onboarding and tabs.
   Headers get 16px top padding.
2. Week view: each day section collapses and expands by tapping its header, with a chevron. Default:
   today and tomorrow open, the rest collapsed. Collapsed shows day, date, "N კერძი · X ₾" (or the range
   when estimated) and the kcal per adult line. Smooth height animation with the Animated API.
3. Welcome screen: save the attached logo as assets/images/sazra-logo.png and show it centered at about
   120px height instead of the text title. Keep the tagline, language pills and Get Started button.
Do not change packages/core. Run npm run typecheck, commit, stop.
```

## S16.2 Error states and accessibility (claude-sonnet-5-5, Medium)

Run /clear, set claude-sonnet-5-5 with Medium effort, then paste:

```
Ticket S16.2. Error states and accessibility pass across apps/mobile.
Error states, each with a next action: no store selected; prices older than their freshness window
(banner, totals labelled estimated); NO_SAFE_FEASIBLE_PLAN (list blocking constraints, link to edit);
BUDGET_NOT_FEASIBLE (show cheapest found total, offer raise budget or fewer meals); offline or Supabase
paused (show cache age, never "synced"); AI search unavailable (use the offline parser, one-line note);
unknown allergens in strict mode (warning on the recipe); recipe nutrition missing (hide the strip, never
show 0).
Accessibility: every Pressable and TouchableOpacity gets a Georgian accessibilityLabel; prices and
nutrition read as words ("4 ლარი 75 თეთრი, AI შეფასება"; "დაახლოებით 620 კილოკალორია"); no status by
color alone; text scales with system font size; long Georgian strings wrap instead of cutting off numbers.
Report the files changed in under 15 lines. Run npm run typecheck. Update docs/PROGRESS.md, commit, stop.
```

## S16.3 Privacy, payload check, tests and build setup (claude-sonnet-5-5, Medium)

Run /clear, set claude-sonnet-5-5 with Medium effort, then paste:

```
Ticket S16.3. Read the "Privacy" section of docs/phase2/architecture-ai.md.
1. About screen and onboarding: a short, plain Georgian and English notice of what goes to the AI service
   (only search text the app cannot read itself), what never does (household members, allergies, budget,
   pantry), that prices may be AI estimates, that nutrition is approximate (USDA FoodData Central), and how
   to turn price sharing off.
2. scripts/check-ai-payloads.ts: statically scan apps/mobile for every call to the ai-gateway and fail if
   a request body includes household, allergy, member, budget or pantry fields. Add it to npm test.
3. Run npm test (all workspaces) and npm run typecheck. If anything fails, list failures in under 10 lines
   and stop.
4. If all pass: add npm run ai:cost (month-to-date usage by function and model from ai_call_log) and
   eas.json with an Android "preview" profile that builds an APK for internal distribution. Tell me the
   exact commands for an EAS Free build and for a local build.
Update docs/PROGRESS.md, commit, stop.
```

Then yourself: `npm i -g eas-cli`, `eas login`, `eas build -p android --profile preview`. The EAS Free plan
has a monthly build quota with no overage charge; if it is used up, build locally with the command
Claude Code gave you. Install the APK on your phone and two others.

## Real-world tests (manual, half a day, the most important check)

Shop test: generate a plan for your household, shop it at one branch, keep the receipt, and compare 20
lines: app price vs paid price, grouped by source (store price list, AI estimate, from shoppers). Write
the median error per source in docs/PROGRESS.md.

Kitchen test: cook three recipes from the plan exactly as written for your household size. Note whether
the portions were enough, too much or too little, and whether any step was unclear. Fix the recipes.

Those two tables answer "is Sazra useful?" honestly, and they make the strongest hackathon slide.

## S16.4 Bug bash (claude-sonnet-5-5, Medium, one session per bug)

Allergy, money and portion bugs first. Two failed attempts, then reset with the debug prompt.

Run /clear, set claude-sonnet-5-5 with Medium effort, then paste:

```
Bug: <what I did, what I expected, what happened, one sentence each>.
Likely files: <1-3 paths if known>.
If it is in packages/core, reproduce it with a failing test first. Fix with the smallest change.
If two attempts fail, stop and tell me what you learned. Update docs/PROGRESS.md, commit.
```

## Before a public release (not part of Phase 2)

Legal review of the Georgian personal data protection law and consumer-information rules; written
permission for any retailer data you display; Google Play developer account and listing; a "report wrong
price" and "report recipe problem" button; then consider in-app dish requests (P6).
