Use when Pranav sends a midday check-in (around 13:00, or the life mod's message says "midday"). About 1 minute. No XP.
**Dates.** Run `date` first. The day lived (`<D>`) is today's date, unless the local time is before 05:00: then it is yesterday's. "Today" below means `<D>`, and "tomorrow" means `<D>+1` (at 01:30 that is the current calendar date). Always pass explicit dates to `life-cal`, never `today` or `tomorrow`.
1. Ask in one message: "Mood right now, 0-10, and one word? And did the morning block happen?" Skip what he already said.
2. If the block didn't happen, ask once what got in the way, and note the trigger. No lecture.
3. Write `~/vault/daily/<D>-midday.md`, never `<D>.md`: the life mod treats that file as the night check-in being done.
   ```
   # <D> midday
   ## Mood       <n> <word>
   ## Morning    block: done / not, <what got in the way>
   ```
4. Record with `life log <D> mood_midday=<n> --source midday`, adding `wake=<HH:MM>` and `work_start=<HH:MM>` if he gave them. That's the only data change here: no `life checkin`, no XP, no streak. Never edit `score.md`; `life` regenerates it.
5. Reply in one line: the afternoon's next block (from `life-cal list <D>`), if there is one.
6. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "midday <D>" && git -C ~/vault push -q`.
Check: `daily/<D>-midday.md` exists; `life day <D>` shows mood_midday.
