Use at the first check-in of a new week (Monday or later), or when Pranav asks for his chart.
1. Run `life render`. `score.md` `## Weeks` and `## Chart` are generated from `data/*.csv` (check-ins, habit %, avg mood, sleep, meals, kcal, caffeine, work h): read them, never edit them.
2. Read last week's `daily/` files for triggers and context. For anything else, query: `life sql "select metric, avg(try_cast(value as double)) from metrics where date >= '<monday>' group by 1"` (views: metrics, nums, wide, checkins).
3. Optional: one insight from the data (for example, sleep on nights after caffeine past 17:00 against the rest), only if there are at least 5 days on each side.
4. Name the most common trigger of the week and one small change for next week (the smallest one that could work). Write both under `## This week` in `me/plan.md`, replacing the old ones.
5. If things look worse for 2 weeks running (fewer check-ins, darker entries), say so gently and raise professional support once.
6. Show him the chart and the one change in at most 6 lines.
7. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "weekly <date>" && git -C ~/vault push -q`.
Check: `score.md` shows this week's row after `life render`.
