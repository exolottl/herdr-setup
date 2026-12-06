# revspot

Shared context for every agent on this project. `alfred` (lead) keeps it current; anyone may propose a
change by telling the lead. Keep it short: facts an agent needs before touching code.

## Repos

- **revspot-backend** (backend, Python): the API and the source of truth for the contract. Owner `jason`.
  PRs into `beta` / `dev` / `staging` / `master`. Its test suite can reach real databases: run only the
  test files covering a change, with `.env` loaded.
- **revspot-mcp** (backend): Revspot's MCP server. Owner `jason`.
- **launchpad-frontend** (frontend): the customer app. Owner `dick`. PRs into `beta` / `dev` / `staging` / `main`.
- **admin-frontend** (frontend): the internal admin app. Owner `dick-admin` (a second `dick`).
- **spot-harness**: owner `tim-harness`.

## Architecture

_How the repos talk to each other; the main modules. alfred: fill in on first run._

## Conventions

- A frontend `main` maps to the backend's `master` when bases must line up.
- Contract changes go through `jason`, who tells `dick` / `dick-admin` what changed.

## Decisions

- 2026-11-26: factory builders may commit, push and open one-commit draft PRs from their own worktrees.
