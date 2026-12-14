# lens

Shared context for every agent on this project. `alfred-lens` (lead) keeps it current; anyone may
propose a change by telling the lead. Keep it short: facts an agent needs before touching code.

## What it is

Lens is a herdr app mod that shows a codebase as architecture. The **Map** shows services, data stores,
queues and external APIs with the edges between them. **Changes** shows a branch's diff as a graph of
functions with their callers and callees. Everything is parsed (tree-sitter, ripgrep, git): no LLM, no
tokens. The goal is an architecture co-pilot (roadmap: issue #26, Moonshots epics #27–#63).

## Repos

- **herdr-lens** (python/uv + herdr mod JS): ~/Projects/work/personal/herdr-lens.
  - Public repo exolottl/herdr-lens, MIT. PRs go into `main`.

## Who owns what

| Agent | Owns |
|---|---|
| damian-lens | the CLI: `src/lens/`, `tests/`, `pyproject.toml` |
| dick-lens | the mod: `main.js`, `lib/`, `mod.json` |
| alfred-lens | plans, splits issues, integrates, keeps this file current |

Prathamesh (GitHub `cursoroid`, human collaborator) has #6, #20, #23 and #24. Don't take those.
Coordinate through the issue if your work touches his.

## Architecture

Read `AGENTS.md` (rules, layout, where new work goes) and `docs/architecture.md` (pipeline, JSON schemas).

- The CLI writes `arch.json`, `diff.json` and `notes.json` under `<absolute-git-dir>/lens/`, one set per worktree.
- The mod reads those files, lays them out with Graphviz and draws them.

## Conventions

- Branches and commits only when Pranav asks (team.md). Then: one branch per issue, `<type>/<issue>-<slug>`;
  Conventional Commits; PR descriptions say `Closes #N`.
- Before a PR:
  1. `uv run ruff check .`
  2. `uv run pytest`
  3. `herdr-app check ~/Projects/work/personal/herdr-lens`, if the mod changed
- New detection needs a fixture repo test plus a test that it isn't detected falsely.
- Screenshots, fixtures and issue text come from public repos only. Never from Paathz or Revspot code.

## Running Lens

- **Installed copy:** `~/.config/herdr-app/mods/lens` stays on `main`. Never edit it.
  To try a branch live, ask bruce to install it there.
- **CLI from this checkout:** `uv run lens map --repo <path>`. `bin/lens` does the same.
- **Pushing:** Pranav's call. When he approves, the repo is on his exolottl account: use
  `GH_TOKEN=$(gh auth token --user exolottl)` for `gh` and git pushes.

## Decisions

- 2026-12-14: the team works in its own clone. The installed mod stays on main, so Pranav's daily Lens never runs a work-in-progress branch.
- 2026-12-14: the CLI is a uv package (`src/lens/`). The mod's view methods are split into `lib/*.js` mixins.
