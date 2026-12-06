Use at the start of Pranav's day ("plan my day") to offer a plan in three sizes.
1. Read `~/vault/now.md` (cycle, this week's targets), yesterday's `~/vault/daily/<yesterday>.md` and `~/vault/fitness/program.md` (next session in rotation). Check the last 7 daily files for areas he's been missing.
2. If today's `~/vault/daily/<today>.md` already has `## Plan`, show it and stop.
3. Ask one question: "How much time today: none, some, or lots?" (skip it if he already said).
4. Write three plans, each a checklist with one line per area (deep subject, light subject, fitness, business). Plans are concrete actions, not topics ("implement LRU cache in Python, 30m"), drawn from the next step in `learn/<subject>/log.md`, `fitness/program.md` and talia's current sector:
   - **Floor (15-20 min total):** the smallest real action per area: one recall rebuild, the floor workout, 10 min of the sector brief.
   - **Normal (1-2 h).**
   - **Big (3 h+).**
   Put streak-at-risk areas first; say it plainly ("fitness: 2 days missed, the floor keeps it alive").
5. When he picks, write `~/vault/daily/<today>.md`:
   `# <today>` then `## Plan (<size>)` with the checklist. Keep the other two sizes out of the file.
6. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "plan <today>"`.
Check: `~/vault/daily/<today>.md` exists with a `## Plan` heading and one line per area.
