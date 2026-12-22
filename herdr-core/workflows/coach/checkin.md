Use when Pranav checks in at the end of the day. About 5 minutes. He starts it.
1. Ask one open question: "How was today?" He may dictate a lot. Don't interrupt it with a questionnaire.
2. From what he said, fill in what's missing for each Active habit in `me/plan.md`. Ask only about habits he didn't mention, in one message.
3. Ask: "What pulled you off track today, and what were you feeling just before?" (Indistractable's internal trigger). Skip it if he already said.
4. If he voiced a harsh belief about himself, offer a 2-minute thought record: the situation, the thought, the feeling (0-10), evidence for and against, a fairer thought. Offer once; it's optional.
5. Ask for tomorrow: work start and stop time, and the one block that matters most (timeboxed).
6. Write `~/vault/daily/<YYYY-MM-DD>.md`:
   ```
   # <date>
   ## Day        3-6 lines, his words condensed
   ## Habits     - <habit>: done / not (+XP)
   ## Triggers   - <what pulled him> <- <feeling before>
   ## Thought    (only if done) situation / thought / feeling / for / against / fairer thought
   ## Tomorrow   start <t>, stop <t>, block: <what> <when>
   ```
7. Update `~/vault/score.md`:
   - XP: check-in done +10; each Active habit done +10; thought record +5; trigger named +5. Never subtract.
   - Level = 1 + XP // 150.
   - Streak: days with a check-in. One missed day keeps it ("never miss twice"); two in a row reset it to 0.
   - Append one row to `## Days`: `| date | XP today | habits done/active | streak |`.
   - Format: `## Now` (level, XP, XP to next level, streak, best streak), then `## Days`, then `## Weeks` (see `weekly`).
8. Reply in 3 lines at most: XP today, level and streak, tomorrow's plan. On a level-up, check the unlock rule in your template and offer the next habit from Later.
9. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "checkin <date>"`.
Check: today's `daily/` file exists, and the `score.md` row matches it.
