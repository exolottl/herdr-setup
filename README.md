# herdr setup

My [Herdr](https://herdr.dev) setup: the desktop app's look and mods, a Bat-family agent team that runs in
herdr-core (`hc`) on any project, and the software factory that turns a typed task into a draft PR.

| Folder | Goes to | What it is |
| --- | --- | --- |
| `herdr-app/` | `~/.config/herdr-app/` | Layouts (`batman`, `traveler`, `my-traveler`, `transparent`), themes, keys, settings, and my own mods (Batman sidebar and agents, Traveler chrome, inbox, and the `factory` board) |
| `herdr-core/` | `~/.config/herdr-core/` | The agent team: `team.md` (rules), one template per role, project profiles (`projects/<name>/project.json` + `CONTEXT.md`), and workflow folders |
| `herdr-tui/` | `~/.config/herdr/` | The terminal version's config and done sound |
| `bin/` | `~/.local/bin/` | `hc-team` (projects, rosters, starts agents anywhere), `factory-task` (starts a builder for one task), `factory-clean` (cleans up after builders) |

Copy each folder to where it goes. herdr-app reloads layouts, keys and mods as they change.

## Agent team

Roles are generic; projects are profiles; every agent has a Bat-family name.

| Role | Name | Owns |
| --- | --- | --- |
| `lead` | `alfred` | A project's plan: splits work across the team, checks it, integrates. Keeps `CONTEXT.md` |
| `backend` | `jason` | Server-side repos and the API contract |
| `frontend` | `dick` | UI repos and wiring them to the API |
| `dev` | `damian` | Any repo not split into backend/frontend |
| `reviewer` | `gordon` | Read-only reviews of diffs and PRs |
| `qa` | `renee` | Reproducing bugs, failing tests first, proving fixes |
| `planner` | `lucius` | PRDs from ideas, after reading the code |
| `builder` | `robin-<task>` | Factory: one task, own worktree, one-commit draft PR |
| `scout` | `tim` | v0/v1 of new personal projects |
| `machine` | `bruce` | This machine, its tools, and the team itself |
| `comms` | `barbara` | Slack and WhatsApp drafts, sent only on approval |

A second copy of a role takes a suffix: `dick-admin`, `jason-shop`.

```sh
hc-team init <folder>            # detect repos, stacks and check commands; write the project profile
hc-team up <project>             # start its team, one tab each in the project's space
hc-team spawn <role> "<task>"    # one agent right here, with this project's context
hc-team who <project>            # roster and who is live
hc-team down <project>           # stop them
hc-team check                    # validate profiles and templates
```

**⌘⇧H** opens the agent handbook (`herdr-app/mods/handbook/`): rules, roles, project context and rosters,
and saved workflows, read live from `~/.config/herdr-core`.

Each agent's first message is a briefing built from the profile: its name, the repos it owns with their check
commands, its teammates and the contract owner. If a startup dialog blocks it, `hc-team` waits and resends;
`hc-team resend <agent>` does it by hand. Workflows are saved per role (`workflows/<role>/`, reused in every
project) or per project (`workflows/projects/<name>/`).

## Software factory

Two floating windows in herdr-app. Typed ideas become PRDs; typed tasks (or PRDs) become one-commit draft PRs in any profiled repo,
each built by its own agent in its own git worktree, so your normal sessions are never touched.

| Piece | File | What it does |
| --- | --- | --- |
| PRD writer (⌘⇧R) | `herdr-app/mods/prd/` | Idea + attachments + repos → starts a `planner`, shows `PRD.md` live, answer its questions, **Build** hands it to the factory (one builder per repo, backend first) |
| Factory board (⌘⇧F) | `herdr-app/mods/factory/` | Task + attachments + repo + base branch → **Build now**; pause / play / interrupt / instruct / open / end builders; your open PRs with a built-in PR viewer (description, checks, diff, Ready for review) |
| `planner` | `herdr-core/templates/planner.md` | Sonnet agent: reads the repos (never edits), asks at most 3 questions, writes `PRD.md` |
| `builder` | `herdr-core/templates/builder.md` | Implements one task in its worktree, runs checks, one clean commit, draft PR into the chosen base, labels `pr=<url>`; stops with an `ask` label when unsure |
| `factory-task` | `bin/factory-task` | `factory-task [--task-dir DIR] <repo> <base> "<task>"`: worktree + `factory/<slug>-<id>` branch cut from `origin/<base>`, starts a builder in its own tab of a Factory space |
| `factory-clean` | `bin/factory-clean` | `--end <builder>` stops it and removes its worktree and branch; with no args, clears builders whose PR is merged or closed |
| Hotkeys | `herdr-app/keys.json` | `cmd-shift-f` → `mod.open:factory`, `cmd-shift-r` → `mod.open:prd` |

### Set it up

Needs herdr-app, herdr-core (`hc`), Claude Code, `gh` (logged in), git.

1. Copy `herdr-app/mods/{factory,prd}` to `~/.config/herdr-app/mods/`, and the two hotkeys into your `keys.json`.
2. Copy `herdr-core/templates/{builder,planner}.md` to `~/.config/herdr-core/templates/`.
3. Copy `bin/{hc-team,factory-task,factory-clean}` to `~/.local/bin/` and `chmod +x` them.
4. Profile your repos: `hc-team init <folder>` for each project, then fix what detection got wrong in
   `~/.config/herdr-core/projects/<name>/project.json` (kinds, base branches, check commands). The boards and
   builders read repos, bases, GitHub slugs and checks from there; only cloned repos on GitHub are offered.
5. Press ⌘⇧F, type a task, pick repo and base, Build now. Data lives under `~/.config/herdr-app/data/{factory,prd}/`.

Paths in the scripts and mods are for this machine (`/Users/pranav/...`): change them to match yours.
