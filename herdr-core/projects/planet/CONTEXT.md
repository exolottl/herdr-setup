# planet

Shared context for every agent on this project. `alfred-planet` (lead) keeps it current; anyone may
propose a change by telling the lead. Keep it short: facts an agent needs before touching code.

## What it is

A 2D planet simulation for Pranav's personal research: settlers carrying philosophy value vectors build a
civilization, and runs compare how the starting mix of philosophies changes outcomes. Design doc:
https://claude.ai/artifact/7NvsYgpisQck4WK6JUCJVn. Current milestone: `docs/PLAN-v0.md` in the repo.

## Repos

- **planet-sim** (dev, Rust + TypeScript): ~/Projects/work/personal/planet-sim. Base `main`.
  - `crates/`, `configs/`: damian-planet. `viewer/`: dick-planet. `docs/`: alfred-planet.

## Architecture

Rust cargo workspace: `engine` (pure, deterministic, no I/O), `store` (SQLite/CSV/JSONL), `cli` (`planet`
binary). `viewer/` is a Vite + TypeScript + PixiJS replay viewer that reads a run's snapshot export.
The snapshot JSON format is the contract between damian-planet and dick-planet; damian-planet owns it.

## Conventions

- Determinism is a hard rule: seeded `rand_chacha` only, ordered maps, sequential float reductions.
- Tunables live in `configs/*.toml`, never hard-coded.
- Viewer dev server runs in a herdr tab via `hc-team serve`, never in the background.

## Decisions

- 2026-12-13: 2D map, not 3D globe. SQLite per run + DuckDB over metrics for analysis; no server DB.
- 2026-12-13: Value space gets two belief axes (Faith, Truth); citizens may convert outright; runs end at a
  fixed year and can be resumed; war comes with diplomacy, borders and bad actors in v2.
- 2026-12-13: Rust and DuckDB are not installed; bruce installs them.
