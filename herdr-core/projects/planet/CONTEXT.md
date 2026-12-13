# planet

Shared context for every agent on this project. `alfred-planet` (lead) keeps it current; anyone may
propose a change by telling the lead. Keep it short: facts an agent needs before touching code.

## What it is

A 2D planet simulation for Pranav's personal research: settlers carrying philosophy value vectors build a
civilization, and runs compare how the starting mix of philosophies changes outcomes. Design doc:
https://claude.ai/artifact/7NvsYgpisQck4WK6JUCJVn. Current milestone: `docs/PLAN-v0.md` in the repo.

## Repos

- **planet-sim** (dev, Rust + TypeScript): ~/Projects/work/personal/planet-sim. Base `main`.
  - Remote: public https://github.com/exolottl/planet-sim (created 2026-12-14 on Pranav's request). Pushes need the `exolottl` gh account; the machine's active gh account is `pranavpaathz`.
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
- 2026-12-13: Eight archetypes in `configs/archetypes.toml`: the design doc's six + Idolaters + Solipsists (values
  confirmed by Pranav; do not tune them, they are starting seeds only). Faith/Truth are 0 except Keepers Faith +0.4,
  Ordainers Faith +0.3, Seekers Truth -0.6.
- 2026-12-13: A citizen's identity is its value vector. `origin_archetype` is kept apart from the current label, which
  is computed from the vector (nearest archetype in v0). Labels are open strings everywhere (engine, metrics, snapshot),
  so later work can cluster value space and name emergent philosophies without a format change.
- 2026-12-13: Pranav wants philosophies to emerge, not only be inherited: within-lifetime drift, conversion triggers and naming value-space clusters are on the v1 list (`docs/BACKLOG-v1.md`). Hut threshold counts any food surplus, foraged included.
- 2026-12-13: Pranav asked damian directly for `planet serve` (live viewing + god-mode nudges: bounty, drought, plague, culture). tiny_http in cli only (approved). Nudges logged in config + `nudge` events; nudged runs marked `treated`, never mixed with controlled experiments. Protocol: `docs/live-protocol.md` (damian owns, dick consumes).

## Viewer

- `viewer/ELEMENTS.md` says what each UI element explains and why it looks that way; `viewer/PRODUCT.md` and `viewer/DESIGN.md` are impeccable's. Look: painted battlemap terrain, light ivory/emerald chrome (Pranav's pick).
- URL params: `?run=<id>`, `?year=<n>`, `?color=label|hunger|health`. Vite serves `../runs` read-only (`/runs/index.json`, nested batch folders too).
- Screenshot check: `playwright screenshot --wait-for-timeout 3000 --viewport-size 1280,800 '<url>' <out.png>`.

## Tooling

- Rust (cargo 1.100.1) from brew rustup, keg-only: PATH is set in `~/.zshrc`; run cargo from a login shell (`zsh -lic`) if not found.
- DuckDB v2.0.1: pass `-no-agent` for plain output when run by an agent.
