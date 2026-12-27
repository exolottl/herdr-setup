Use at the first check-in of a new month (after `weekly` if both are due), or when Pranav asks for a month review. About 5 minutes. A WOOP review: wish, outcome, obstacle, plan.
1. Run `date`. The month is the one the day lived (`<D>`) falls in. Read that month's section in `~/vault/me/months.md` (his picture of this month) and `## This month` in `~/vault/me/plan.md` (last month's plan, if any).
2. Look back, briefly: `life sql "select kind, count(*) from events where date >= '<first of last month>' and date < '<first of this month>' group by 1"`, and last month's if-then plan. Did it get used? Say it in 1-2 lines, no grading.
3. Wish and outcome: read him the month's picture from `months.md` in one line, then ask: "What's real in that picture, and what's just the picture?" Let him say which part he still wants this month.
4. Picture the process: ask him to imagine one ordinary day of this month working towards it, including where it gets hard. Not only the finish line.
5. Obstacle: "What inside you is most likely to get in the way this month?" (an internal trigger, a feeling, a habit, not only outside events). Name one.
6. Plan: one if-then plan for that obstacle, plus one concrete step this month toward the 2027 intention (`me/intention-2027.md`), framed as freedom, not proof of worth: "If <obstacle>, then I <small action>." Keep last month's if it is still the right one.
7. Write it under `## This month` in `me/plan.md`, replacing the old one:
   ```
   ## This month (<YYYY-MM>)
   wish: <one line>
   obstacle: <one line>
   if <obstacle>, then <action>
   toward 2027: <one step>
   ```
   If `months.md` has no section for this month, ask for the wish in one question and add a short section in his words.
8. Record it: `life event <D> thought --at "<now>" --note "WOOP <YYYY-MM>"`.
9. Reply in 3 lines at most: the wish, the obstacle, the if-then plan.
10. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "monthly <YYYY-MM>" && git -C ~/vault push -q`.
Check: `me/plan.md` has `## This month (<YYYY-MM>)` with an if-then line.
