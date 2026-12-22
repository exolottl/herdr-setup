Use when Pranav checks in at the end of the day. About 5 minutes. He starts it.
0. Read every `~/vault/reminders/<YYYY-MM-DD>.md` dated today or earlier with `status: open`. Raise each once, briefly, after his day (step 1). When it is dealt with, set `status: done` and add one line of outcome.
1. Ask one open question: "How was today?" He may dictate a lot. Don't interrupt it with a questionnaire.
2. Ask: "Mood right now, 0-10, and one word?" Skip it if he already gave both.
3. From what he said, fill in what's missing for each Active habit in `me/plan.md`. Ask only about habits he didn't mention, in one message.
4. Ask: "What pulled you off track today, and what were you feeling just before?" (Indistractable's internal trigger). Skip it if he already said.
5. If he voiced a harsh belief about himself, offer a 2-minute thought record: the situation, the thought, the feeling (0-10), evidence for and against, a fairer thought. Offer once; it's optional.
6. Ask for tomorrow: work start and stop time, and the one block that matters most (timeboxed).
7. Put tomorrow in his calendar with `~/.local/bin/life-cal` (it prints JSON; exit 3 or 4 means the calendar isn't connected: tell him, skip this step):
   - `life-cal list tomorrow`, then `life-cal add <YYYY-MM-DDTHH:MM> <HH:MM> <title>` for each block that's missing. Plain labels only ("Deep work", "Business block"): the calendar is outside the vault.
   - To change a block: `life-cal rm <YYYY-MM-DDTHH:MM>` (its start), then add the new one. Never run `life-cal clear` without `--keep "Midday check-in" --keep "Check in with leslie"`: it would remove those events too.
   - Keep "Midday check-in" (13:00-13:10) and "Check in with leslie" (22:00-22:15) on every day for the next 7 days: `life-cal list <date>` for each, and add whichever is missing.
8. Write `~/vault/daily/<YYYY-MM-DD>.md`:
   ```
   # <date>
   ## Day        3-6 lines, his words condensed
   ## Mood       midday <n> <word> / night <n> <word>   (midday from daily/<date>-midday.md if it exists, else "midday -")
   ## Habits     - <habit>: done / not (+XP)
   ## Triggers   - <what pulled him> <- <feeling before>
   ## Thought    (only if done) situation / thought / feeling / for / against / fairer thought
   ## Tomorrow   start <t>, stop <t>, block: <what> <when>
   ```
9. Update `~/vault/score.md`:
   - `## Mood` table `| date | midday | night |`: fill tonight's night value (0-10) in today's row; add the row with midday `-` if missing.
   - XP: check-in done +10; each Active habit done +10; thought record +5; trigger named +5. Never subtract.
   - Level = 1 + XP // 150.
   - Streak: days with a check-in. One missed day keeps it ("never miss twice"); two in a row reset it to 0.
   - Append one row to `## Days`: `| date | XP today | habits done/active | streak |`.
   - Format: `## Now` (level, XP, XP to next level, streak, best streak), then `## Days`, then `## Mood`, then `## Weeks` and `## Chart` (see `weekly`). The life mod charts `## Days` and `## Mood`: keep their columns exactly.
10. Reply in 3 lines at most: XP today, level and streak, tomorrow's plan. On a level-up, check the unlock rule in your template and offer the next habit from Later.
11. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "checkin <date>" && git -C ~/vault push -q`.
Check: today's `daily/` file exists with a Mood line, the `score.md` row matches it, and `life-cal list tomorrow` shows tomorrow's blocks.
