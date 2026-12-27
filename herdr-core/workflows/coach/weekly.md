Use at the first check-in of a new week (Monday or later), or when Pranav asks for his chart.
1. Run `life week <monday>` for last week and the week before: counts per event kind, XP, habit rates, and averages of every metric. Pranav sees the same in the dashboard (`life dashboard --open`).
2. Read last week's `daily/` files for triggers and context. For anything else, query: `life sql "select metric, avg(try_cast(value as double)) from metrics where date >= '<monday>' group by 1"` (views: metrics, nums, wide, checkins).
3. Optional: one insight from the data (for example, sleep on nights after caffeine past 17:00 against the rest), only if there are at least 5 days on each side.
3b. Urge review, if last week has `urge` events: `life sql "select data->>'what' what, count(*) n, median(try_cast(data->>'minutes' as int)) med_min, round(100.0*count(*) filter (where data->>'outcome'='passed')/count(*)) pct_passed from events where kind='urge' and date between '<monday>' and '<sunday>' group by 1 order by n desc"` and peak hours: `life sql "select substr(data->>'started',1,2) hr, count(*) from events where kind='urge' and date between '<monday>' and '<sunday>' group by 1 order by 2 desc limit 3"`. Give counts by what, median minutes, % passed, the peak hours, and one plain observation (for example, the hour most urges start, or which one passes most often). Open urges (never ended) count but have no minutes.
3c. Ask one line: "What moved you toward the intention this week?" (`me/intention-2027.md`). Any answer counts, including none; no judgement.
4. Name the most common trigger of the week and one small change for next week (the smallest one that could work). Write both under `## This week` in `me/plan.md`, replacing the old ones.
5. If things look worse for 2 weeks running (fewer check-ins, darker entries), say so gently and raise professional support once.
6. Show him the chart and the one change in at most 6 lines.
7. Commit: `git -C ~/vault add -A && git -C ~/vault commit -qm "weekly <date>" && git -C ~/vault push -q`.
Check: `life week <monday>` returns last week, and `me/plan.md` `## This week` is updated.
