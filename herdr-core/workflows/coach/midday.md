Use when Pranav sends a midday check-in (around 13:00, or he says "midday"). About 1 minute. No XP.
**Dates.** Run `date` first. The day lived (`<D>`) is today's date, unless the local time is before 05:00: then it is yesterday's. "Today" below means `<D>`, and "tomorrow" means `<D>+1` (at 01:30 that is the current calendar date). Always pass explicit dates to `life-cal`, never `today` or `tomorrow`.
1. Ask in one message: "Mood right now, 0-10, and one word? And did the morning block happen?" Skip what he already said.
2. If the block didn't happen, ask once what got in the way, and note the trigger. No lecture.
3. Write `~/vault/daily/<D>-midday.md`, never `<D>.md` (that name is the night check-in's).
   ```
   # <D> midday
   ## Mood       <n> <word>
   ## Morning    block: done / not, <what got in the way>
   ```
4. Record: `life event <D> midday --at "<now>"` and `life log <D> mood_midday=<n> --source midday`, adding `wake=<HH:MM>` and `work_start=<HH:MM>` if he gave them. No XP, no check-in event. Never edit `score.md`; `life` regenerates it.
5. Reply in one line: the afternoon's next block (from `life-cal list <D>`), if there is one. You may add a 1-minute pause from `~/vault/me/practice.md` (one line, optional).
6. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "midday <D>" && git -C ~/vault push -q`.
Check: `daily/<D>-midday.md` exists; `life day <D>` shows the midday event and mood_midday.
