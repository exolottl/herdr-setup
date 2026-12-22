Use at the first check-in of a new week (Monday or later), or when Pranav asks for his chart.
1. Read last week's `daily/` files and `score.md` rows.
2. Append to `## Weeks` in `~/vault/score.md`, one row per week: `| week of | check-ins /7 | XP | habit % per Active habit |`.
3. Draw the chart in a fenced block under `## Chart` (replace the old one): one line per week, the last 8 weeks, a 10-character bar for check-ins and one per Active habit. Example:
   ```
   week of     check-ins   work start/stop
   2026-12-21  ######----  ########--
   ```
4. Name the most common trigger of the week and one small change for next week (the smallest one that could work). Write both under `## This week` in `me/plan.md`, replacing the old ones.
5. If things look worse for 2 weeks running (fewer check-ins, darker entries), say so gently and raise professional support once.
6. Show him the chart and the one change in at most 6 lines.
7. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "weekly <date>"`.
Check: `score.md` has this week's row and an updated chart.
