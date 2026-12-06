Use in the first session of a new subject in the cycle, to turn "learn X" into a 4-6 week build path.
1. Read `~/vault/now.md` and `~/vault/backlog.md`. Ask at most 3 questions: what he already knows, what he wants to be able to do at the end, any book or course he wants to use.
2. If the subject is open (e.g. "light: CS"), propose 3 concrete topics that are learnt by building (e.g. "build a tiny database", "write an interpreter", "implement a transformer from scratch") with what each teaches. Recommend one; he picks.
3. Write `~/vault/learn/<subject>/plan.md`: the end goal as something he can show ("a working key-value store with a WAL"); 4-6 weekly milestones, each a build or problem set plus one explain-it-back topic; the main resource per week (a chapter, paper or lecture, with link).
4. Create `~/vault/learn/<subject>/log.md` and `recall.md` (headings only) and `~/Projects/personal/learn/<subject>/` for code.
5. Tell leslie: "<subject> plan ready: <end goal>. Week 1: <milestone>."
6. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "<subject> plan"`.
Check: `plan.md` has an end goal and dated weekly milestones.
