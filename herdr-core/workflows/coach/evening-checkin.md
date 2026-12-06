Use at the end of Pranav's day (a `nudge: evening` or "check in") to record what really happened in two minutes.
1. Read `~/vault/daily/<today>.md` and any one-line reports teammates sent today (ducard, cassandra, talia).
2. Pre-fill what the reports already say, then ask in one message: what did you do per area, one thing you learned, energy 1-5. Accept terse answers ("learn 30 built x, gym skip, biz 20").
3. Append to `~/vault/daily/<today>.md` exactly this block (the streaks parse it):
   ```
   ## Check-in
   - learn: <minutes and what, or skip>
   - fitness: <session and size, or skip>
   - business: <minutes and what, or skip>
   - learned: <one sentence in his words>
   - energy: <n>/5
   ```
   Tick the plan's checkboxes that were done.
4. Run `life-stats`. Reply with one line: streaks, and the one thing for tomorrow (the area most at risk, at floor size). No praise, no guilt.
5. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "check-in <today>"`.
Check: `life-stats --json` shows today as checked in.
