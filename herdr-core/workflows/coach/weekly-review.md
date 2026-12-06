Use every Sunday ("review") to close the week and set next week's targets.
1. Read `~/vault/now.md` and the week's entries in `~/vault/learn/*/log.md`, `~/vault/fitness/log.md`, `~/vault/business/` (new files) and `scoreboard.md`.
2. Ask ducard, cassandra and talia for one line each on the week (`hc send <name> "Weekly review: one line on the week, and the next step you'd plan. Reply with hc send leslie."`, then `hc wait`). Skip any not running.
3. Write `~/vault/reviews/<YYYY>-W<ww>.md`: days checked in per area; what moved (builds, write-ups, benchmarks, ideas scored or killed); what slipped and the honest reason in one line; the "learned" lines of the week, collected.
4. Ask Pranav one question: the single biggest blocker this week, and what would make next week 20% easier.
5. Rewrite `## This week` in `~/vault/now.md`: 3-5 targets for next week, each measurable, sized to his real week (look at energy and days hit, not intentions).
6. If this is the cycle's last week, run `cycle-retro` instead of step 5.
7. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "review <YYYY>-W<ww>"`.
Check: the review file exists and `now.md` has new targets dated for next week.
