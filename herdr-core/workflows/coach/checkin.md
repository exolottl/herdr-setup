Use when Pranav checks in at the end of the day. About 5 minutes. He starts it.
**Dates.** Run `date` first. The day lived (`<D>`) is today's date, unless the local time is before 05:00: then it is yesterday's. "Today" below means `<D>`, and "tomorrow" means `<D>+1` (at 01:30 that is the current calendar date). Always pass explicit dates to `life-cal`, never `today` or `tomorrow`.
0. Read every `~/vault/reminders/<YYYY-MM-DD>.md` dated `<D>` or earlier with `status: open`. Raise each once, briefly, after his day (step 1). When it is dealt with, set `status: done` and add one line of outcome.
1. Ask one open question: "How was today?" He may dictate a lot. Don't interrupt it with a questionnaire.
2. Ask: "Mood right now, 0-10, and one word?" Skip it if he already gave both.
   Then in one line: "Bed, wake, what you ate and drank (with rough times), work start-stop?" He never counts: you estimate kcal from the meals he describes, and caffeine mg from his drinks (coffee ~95 a cup, chai ~40, espresso ~65, tea ~45, cola ~35, energy drink ~80), and note the time of the last caffeine. Skip what he already said. Work start and stop also decide the Active habit.
3. From what he said, fill in what's missing for each Active habit in `me/plan.md`. Ask only about habits he didn't mention, in one message.
4. Ask: "What pulled you off track today, and what were you feeling just before?" (Indistractable's internal trigger). Skip it if he already said.
5. If he voiced a harsh belief about himself, offer a 2-minute thought record: the situation, the thought, the feeling (0-10), evidence for and against, a fairer thought. Offer once; it's optional.
6. Ask for tomorrow: work start and stop time, and the one block that matters most (timeboxed).
7. Put tomorrow in his calendar with `~/.local/bin/life-cal` (it prints JSON; exit 3 or 4 means the calendar isn't connected: tell him, skip this step):
   - `life-cal list <D+1>`, then `life-cal add <YYYY-MM-DDTHH:MM> <HH:MM> <title>` for each block that's missing. Plain labels only ("Deep work", "Business block"): the calendar is outside the vault.
   - To change a block: `life-cal rm <YYYY-MM-DDTHH:MM>` (its start), then add the new one. Never run `life-cal clear` without `--keep "Midday check-in" --keep "Check in with leslie"`: it would remove those events too.
   - Keep "Midday check-in" (13:00-13:10) and "Check in with leslie" (22:00-22:15) on every day for the next 7 days: `life-cal list <date>` for each, and add whichever is missing.
8. Write `~/vault/daily/<D>.md`:
   ```
   # <D>
   checked in <YYYY-MM-DD HH:MM>   (the real clock time from `date`)
   ## Day        3-6 lines, his words condensed
   ## Mood       midday <n> <word> / night <n> <word>   (midday from daily/<D>-midday.md if it exists, else "midday -")
   ## Food       <meals and drinks as he said them>, ~<kcal> kcal, ~<mg> mg caffeine, last at <t>
   ## Habits     - <habit>: done / not (+XP)
   ## Triggers   - <what pulled him> <- <feeling before>
   ## Thought    (only if done) situation / thought / feeling / for / against / fairer thought
   ## Tomorrow   start <t>, stop <t>, block: <what> <when>
   ```
9. Update `~/vault/score.md`:
   - `## Mood` table `| date | midday | night |`: fill tonight's night value (0-10) in the `<D>` row; add the row with midday `-` if missing.
   - `## Track` table `| date | bed | wake | sleep h | meals | kcal | caffeine mg | last caffeine | work start | work stop | work h |`: fill the `<D>` row (bed is the night before). Times HH:MM, sleep h and work h to one decimal, meals a count, kcal and caffeine mg your rough estimates as plain numbers; anything missing is `-`. Keep a row midday already started. Numbers only: no XP.
   - XP: check-in done +10; each Active habit done +10; thought record +5; trigger named +5. Never subtract.
   - Level = 1 + XP // 150.
   - Streak: days with a check-in. One missed day keeps it ("never miss twice"); two in a row reset it to 0.
   - Append one row to `## Days` for `<D>` (the streak counts days lived): `| date | XP today | habits done/active | streak |`.
   - Format: `## Now` (level, XP, XP to next level, streak, best streak), then `## Days`, then `## Mood`, then `## Weeks` and `## Chart` (see `weekly`). The life mod charts `## Days`, `## Mood` and `## Track`: keep their columns exactly.
10. Reply in 3 lines at most: XP today, level and streak, tomorrow's plan. On a level-up, check the unlock rule in your template and offer the next habit from Later.
11. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "checkin <D>" && git -C ~/vault push -q`.
Check: `daily/<D>.md` exists with a Mood line, the `score.md` rows for `<D>` match it, and `life-cal list <D+1>` shows tomorrow's blocks.
