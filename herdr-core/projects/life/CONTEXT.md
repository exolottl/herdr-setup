# life

Pranav's life setup, run from the vault (`~/vault`, private). Personal details live in the vault, not here.

## How it works

- **One agent, leslie (coach).** Pranav starts an end-of-day check-in himself, often dictated with Wispr Flow.
- **Intake first:** his story goes to `~/vault/me/story.md`, his plan to `~/vault/me/plan.md` (Active habits, Later, pacts).
- **A small game:** XP, levels and a "never miss twice" streak in `~/vault/score.md`, plus a weekly text chart.
  A new habit unlocks only after a level-up and steady check-ins.
- Approach: Nir Eyal's *Indistractable* (internal triggers, timeboxing, pacts).

## Files

| Path | What |
| --- | --- |
| `me/` | story and plan |
| `daily/` | one file per check-in |
| `score.md` | XP, level, streak, weekly chart |
| `reminders/` | one file per day with something to raise at that check-in (`status: open` / `done`) |
| `business/`, `learn/`, `fitness/`, `reviews/`, `now.md`, `backlog.md` | old logs from the cycle setup: read only |

leslie commits and pushes every vault change to exolottl/vault (private), at Pranav's request (2026-12-23). The remote is HTTPS with a repo-local credential helper that uses gh's exolottl login.

## Decisions

- 2026-12-07: set up as cycles (deep + light subject) with four agents: leslie, ducard, cassandra, talia.
- 2026-12-23: simplified at Pranav's request: leslie only; ducard, cassandra and talia removed from this profile.
  Start with work start/stop and daily reflection; other habits unlock slowly. Check-ins are started by Pranav.
  Old template and workflows backed up in `~/.config/herdr-core/state/bak-2026-12-23-life/`.
