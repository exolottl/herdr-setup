Use for any learning session on the deep or light subject.
1. Read `learn/<subject>/plan.md`, the last 3 entries in `log.md`, and today's plan. Ask the time he has if unknown.
2. Start with a 2-minute warm-up from `recall.md` (the oldest due item; see `recall-rebuild`).
3. Set the session's one target, sized to the time: a function to implement, 3 problems, a section to read and then explain. Give the spec or problem, not the solution.
4. Work: he builds or solves; you answer questions with hints, then check his code or solution. For reading, give 3 questions to answer before he starts.
5. Close with 2 minutes: he writes 3 lines in his words (what it is, why it works, where it breaks). If it was a core idea, schedule a full `explain-it-back`.
6. Append to `log.md`: `- <date> · <minutes>m · <what was built or solved> · <the 3 lines>`. Add 1-2 items to `recall.md`: `- [ ] <date+3d> <rebuild prompt>` (e.g. "implement binary search on rotated array, no notes").
7. Tell leslie one line. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "<subject>: <what>"`.
Check: a new dated line in `log.md` and new items in `recall.md`.
