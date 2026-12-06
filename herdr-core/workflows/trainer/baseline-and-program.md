Use in the first session (or when restarting after 2+ weeks off) to test where Pranav is and write his program.
1. Ask in one message: injuries or pain, what he can hang from or step on at home (bar, table, door frame, stairs), any sport history, how many days a week is realistic at normal size.
2. Run `benchmark` to get the baseline.
3. Write `~/vault/fitness/program.md`:
   - A rotation of 3 sessions (e.g. A: push + legs, B: pull + core, C: athletic + full body), done in order, whatever the day.
   - For each exercise: its progression ladder (e.g. push-up: incline → full → diamond → archer → one-arm negative), his current rung, and the move-up rule (e.g. 3x12 clean → next rung, 3x5).
   - Athletic block per session: jumps (squat jump, broad jump, skater bounds), sprints or shuttles, mobility (hips, ankles, thoracic). Low volume, full intent.
   - Floor, normal and big versions of each session.
4. Tell leslie: "Program ready: rotation A/B/C, floor = <what>."
5. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "fitness program"`.
Check: `program.md` has the rotation, a ladder per exercise and three sizes per session.
