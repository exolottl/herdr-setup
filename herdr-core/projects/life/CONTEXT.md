# life

Pranav's life setup, run from the vault (`~/vault`, private). Personal details live in the vault, not here.

## How it works

- **One agent, leslie (coach).** Pranav starts an end-of-day check-in himself, often dictated with Wispr Flow.
- **Intake first:** his story goes to `~/vault/me/story.md`, his plan to `~/vault/me/plan.md` (Active habits, Later, pacts).
- **A small game:** XP, levels and a "never miss twice" streak computed by `life score` from the events; Pranav sees it in the dashboard.
  A new habit unlocks only after a level-up and steady check-ins.
- Approach: Nir Eyal's *Indistractable* (internal triggers, timeboxing, pacts).

## Files

| Path | What |
| --- | --- |
| `me/` | story and plan |
| `daily/` | one file per check-in |
| `data/` | the agent-only database: `metrics.csv` (date,metric,value,source), `events.csv` (date,at,kind,xp,data,note), `schema.json` (metrics, event kinds, rules). Written only by `tools/life` |
| `tools/` | `life` (the CLI, symlinked to ~/.local/bin/life), `dashboard.html` (template) and its fonts |
| `dashboard/` | built view, `life dashboard --open` (gitignored, rebuilt on every write) |
| `reminders/` | one file per day with something to raise at that check-in (`status: open` / `done`) |
| `business/`, `learn/`, `fitness/`, `reviews/`, `now.md`, `backlog.md` | old logs from the cycle setup: read only |

leslie commits and pushes every vault change to exolottl/vault (private), at Pranav's request (2026-12-23). The remote is HTTPS with a repo-local credential helper that uses gh's exolottl login.

## Decisions

- 2026-12-07: set up as cycles (deep + light subject) with four agents: leslie, ducard, cassandra, talia.
- 2026-12-23: simplified at Pranav's request: leslie only; ducard, cassandra and talia removed from this profile.
  Start with work start/stop and daily reflection; other habits unlock slowly. Check-ins are started by Pranav.
  Old template and workflows backed up in `~/.config/herdr-core/state/bak-2026-12-23-life/`.
- 2026-12-23: numbers moved from score.md tables to data/*.csv, written by the `life` CLI (validated against schema.json); score.md is generated. Analysis: `life sql` (DuckDB).
- 2026-12-23: redesign at Pranav's request: the CLI lives in the vault (tools/life); events replace check-in rows (kinds: checkin, midday, habit, trigger, thought, reminder, unlock; agents can add kinds and metrics); score.md removed; the Herdr life mod removed (archived in state/bak-2026-12-23-life/mod-life); Pranav views a dashboard, input only through agents.
