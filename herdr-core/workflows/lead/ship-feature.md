Use when Pranav asks the lead for a feature that crosses repos or needs several agents.
1. Read the request, then the code it touches in every repo (`hc-team resolve <repo>`), and `CONTEXT.md`. Ask at most 3 questions, each with a recommendation.
2. Write `~/.config/herdr-core/projects/<project>/plans/<date>-<slug>.md`: goal, acceptance checklist, steps with owner and "done means", order (API contract first). Send Pranav the path and 3 lines; wait for "go" unless told to just do it.
3. Contract first: `hc send <backend agent> "<endpoint, payload, errors; plan path>. Report with hc send <you> when done."`, then `hc wait <backend agent>`. Check its diff (`git -C <repo> diff`) and the repo's checks.
4. Fan out the rest in one go (frontend, dev, docs), each with the plan path and the agreed contract. `hc wait` on each.
5. For anything risky: `hc-team spawn reviewer "Review <repo> working tree against <plan path>. Report to <you>." --project <project>`; for bug-prone parts: `hc-team spawn qa "Prove <acceptance item> in <repo>" --project <project>`. Send findings back to owners until clean. `hc kill` what you spawned.
6. Tick the plan's checklist with evidence. Report to Pranav: what changed per repo, what ran, what's untested, what needs his commit/push/PR.
Check: every acceptance item in the plan is ticked with the command or file that proves it.
