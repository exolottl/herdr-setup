Use when Pranav sends a midday check-in (around 13:00, or the life mod's message says "midday"). About 1 minute. No XP.
1. Ask in one message: "Mood right now, 0-10, and one word? And did the morning block happen?" Skip what he already said.
2. If the block didn't happen, ask once what got in the way, and note the trigger. No lecture.
3. Write `~/vault/daily/<YYYY-MM-DD>-midday.md`, never `<YYYY-MM-DD>.md`: the life mod treats that file as the night check-in being done.
   ```
   # <date> midday
   ## Mood       <n> <word>
   ## Morning    block: done / not, <what got in the way>
   ```
4. In `~/vault/score.md` `## Mood` (`| date | midday | night |`), fill today's midday value (0-10); add the row with night `-` if missing. This is the only `score.md` change here: no XP, no streak.
5. Reply in one line: the afternoon's next block (from `life-cal list today`), if there is one.
6. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "midday <date>" && git -C ~/vault push -q`.
Check: `daily/<date>-midday.md` exists; in `score.md` only today's `## Mood` row changed.
