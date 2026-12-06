Use on a project's first run, or when `CONTEXT.md` still has placeholders, to give every agent a true picture of the project.
1. For each repo in `project.json`: read `README`, `CLAUDE.md`/`AGENTS.md`, the entry points, the routing or command layer, the data models, the test setup, CI config (`.github/workflows`).
2. Run each repo's checks from the profile once; note which work, which fail, and the real commands (fix `check` in `project.json` through bruce if detection was wrong).
3. Fill `CONTEXT.md`: what it is (one paragraph); per repo, its job and main modules with paths; how the repos talk (endpoints, queues, shared DB); conventions (branching, commit style, test rules, lint); gotchas (slow or dangerous tests, env needs).
4. Keep it under ~150 lines: facts an agent needs before touching code, no tutorials.
Check: no `_..._` placeholders left in `CONTEXT.md`, and every repo's check commands were run once.
