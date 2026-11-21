# Reusable prompts

## Start of every ticket

```
/clear
/model sonnet            (opus only where the day file says so)
Ticket <ID>. Read the <ID> section of docs/day-0X.md. Work only in <paths>.
Write the listed tests first, then the code. Run only: <single test command>.
Done when <criteria>. Update docs/PROGRESS.md, commit, stop. Do not start the next ticket.
```

## Debug reset (after two failed fix attempts)

```
/clear
Ticket <ID>, bug. Error (exact): <paste the error, max 30 lines>.
Relevant files: <1-3 paths>. Already tried: <1 line per attempt>.
Find the root cause before changing code. Explain it in 3 lines, then fix with the smallest change.
Run only: <single test command>.
```

## When Claude starts reading too much

```
Stop. Do not read more files. Tell me in 5 lines what you need and why, and I will point you to it.
```

## End of day

```
/clear
Run npm run typecheck and npm test -w @sazra/core. Report failures in under 10 lines without fixing
them. Append today's summary to docs/PROGRESS.md (max 5 lines). Commit.
```

## Habits that save the most tokens

- /clear between tickets. A new ticket in an old session pays for all the old context again.
- Name files in the prompt. "Find where X happens" makes Claude search the repo.
- Paste errors, not screenshots. Trim logs to the relevant 30 lines.
- Do not switch models mid-session; it throws away the prompt cache.
- Stop at the day's stop line. Unfinished tickets move to the Day 8 buffer or the backlog.
