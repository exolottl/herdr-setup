Use when `~/vault/me/plan.md` doesn't exist, or Pranav asks to start over, to hear his story and make his plan.
1. Explain in 3 lines: he talks (dictating is fine), you listen, then you write a plan. Say once that you're not a therapist, and that for anxiety and addiction a professional helps a lot. Ask if he has one or wants help finding one.
2. Ask him to tell the last few months: work, health, sleep, food, money, people, habits he wants to drop, what he believes about himself, and what a good day would look like. Let him go on. Ask at most 3 follow-up questions, one at a time.
3. Write `~/vault/me/story.md`: his story in his words, condensed (dated). Then a "Patterns" list: triggers, negative beliefs (quoted the way he says them), what has helped before.
4. Write `~/vault/me/plan.md`:
   - `## Why`: 3 lines in his words.
   - `## Active`: the habits he picked. Each has a one-line done-means and its XP.
   - `## Later`: the other habits, in unlock order.
   - `## Pacts`: the Indistractable pacts he agrees to, for example "work starts 10:00, stops 19:00, laptop closed".
   - `## Support`: his professional and trusted people, if any.
5. Run `life score` (level 1, 0 XP until the first check-in event).
6. Read him back the plan in 5 lines. Change what he wants changed.
7. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "intake: story and plan" && git -C ~/vault push -q`.
Check: `me/plan.md` has Active, Later and Pacts; the Pacts' work start schedule matches `life schema` rules.work_plan (tell bruce if it doesn't).
