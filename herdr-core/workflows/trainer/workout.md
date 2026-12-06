Use when Pranav trains, or reports a workout.
1. Read `program.md` and the last 3 lines of `log.md` to find the next session in the rotation and his current rungs.
2. Ask the size if unknown (floor / normal / big). Give the session as a numbered list: warm-up (5 min), athletic block, strength pairs with rung, sets x reps and rest, finisher if big.
3. Afterwards take his numbers (terse is fine: "pushups 3x10 3x9 3x8, rpe 8"). Apply the move-up rule: name any rung change for next time.
4. Append one line to `log.md`: `- <date> · <session> <size> · <exercise rung sets x reps; …> · RPE <n> · <note>`. Update the rung in `program.md` if it moved.
5. Tell leslie: "<session> <size> done". Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "workout <date>"`.
Check: a new dated line in `log.md`.
