# paathz

Shared context for every agent on this project. `alfred` (lead) keeps it current; anyone may
propose a change by telling the lead. Keep it short: facts an agent needs before touching code.

## What it is

Paathz is a hospitality talent marketplace. Candidates (talent) build profiles with CVs and short
videos; employers (recruiters, scoped to organizations and their sites/venues) post jobs, hire and
pay by subscription (Stripe). A Python AI service parses CVs/videos and ranks job/candidate matches.
Internal staff run moderation and audit from an admin dashboard.

## Repos

- **paathz-app** (dev, node/pnpm monorepo): ~/Projects/work/paathz/paathz-app. Remote
  `git@github-paathz:Paathz-com/paathz-app.git` (SSH alias, never another remote). PRs into `main`;
  other long-lived bases: `develop`, `staging`, `demo`.

Workspaces (`pnpm-workspace.yaml`):

| Path | Stack | Job |
| --- | --- | --- |
| `frontend/` | Next.js 16 static export, React 19, Tailwind, MapLibre, Stripe.js | Candidate + recruiter web app (:3000) |
| `admin/` | React 19, Vite, Mantine v8, Refine v5 | Internal admin dashboard, English-only, separate admin session auth (:3100) |
| `backend/` | Express 5, Node 24, TS, Mongoose | REST API (:4000); routes `backend/src/routes`, services `backend/src/services` (~116), models (~71), workers `backend/src/workers` |
| `processing/` | Python 3.12, FastAPI, Celery, Motor/PyMongo, uv | AI brain: CV/video parsing, recommendations, nightly retrain (:8000) |
| `common/` | TS | `@paathz/common`: shared enums, types, i18n (`common/src/i18n/`) |
| `tests/` | vitest / Playwright | Cross-package tests |

Key docs: `claude.md` (house rules, short), `agents.md` (1600-line rulebook: read the section for
the area you touch), `docs/ARCHITECTURE.md`, `docs/DB_SCHEMA.md`, `docs/REVIEW_CHECKLIST.md`
(shipped defect classes: read before any review), `processing/docs/PROCESSING_FLOW.md`.

## Architecture

- frontend -> backend: JWT access + refresh rotation. admin -> backend: admin session
  (`admin_sessions`). Backend routes mount unprefixed locally (`/system/...`, `/health`).
- backend <-> processing: HTTP both ways with shared `X-Internal-Api-Key`. Backend calls processing
  `/sync/*` (CV/video ingest, `/sync/score` sync 90s); processing calls back `/v1/internal/*`.
  Exception: job feature extraction is a direct `RPUSH q:process_job` onto Valkey.
  Backend reaches processing at `http://localhost:8000` (`config.development.ts`; `agents.md` says 8100, stale).
- Data: MongoDB (UUID `_id`, soft-delete plugin, 73 collections); hosted envs run **AWS DocumentDB
  8.0**, local runs real Mongo 8. Valkey/Redis: sessions, cache, OTP, Celery broker (DB0), rec cache (DB1).
- Node queue: RabbitMQ locally, SQS FIFO + DLQ in prod. 6 workers: video, cleanup, email,
  billing sweep (in API process), article-publish, job-lifecycle.
- Multi-tenancy: employer/hiring/billing data scoped by `organizationId` + `siteId`, injected by middleware.
- Storage: S3 in prod; locally an S3-compatible server on `localhost:9000`, path-style
  (`backend/src/services/s3.service.ts`, `processing/config/infra_config_development.py`),
  creds `paathz` / `paathz_dev_s3`, buckets `paathz-uploads-dev`, `paathz-temp-uploads-dev`.
- External: Stripe, Zendesk SSO, SES (SendGrid fallback), LLMs (OpenAI, Claude via Bedrock, Gemini).

## Local dev

- Node 24 (fnm reads `.node-version`), pnpm 11.5.2 (`packageManager`; README fixed in the uncommitted 2026-12-09 change), uv, colima.
- Services: `docker compose -f backend/docker-compose.local.yml up -d mongodb redis redis-commander rabbitmq`.
  Full stack incl. MinIO: `pnpm run docker:up` (in the `paathz-infra` tab). MinIO = `cgr.dev/chainguard/minio:latest` (uncommitted swap, 2026-12-09).
- `pnpm run dev`: frontend :3000, admin :3100, API :4000. Pranav wants one tab per module (2026-12-09): `paathz-infra` (docker compose foreground: mongodb redis redis-commander rabbitmq), `paathz-common` (tsc --watch), `paathz-backend`, `paathz-frontend`, `paathz-admin`, `paathz-processing` (`processing:apple`, native gunicorn + celery). Reuse them (`hc ls`, `hc read <tab>`), never start a second. Servers always via `hc-team serve`, never background. Processing: `pnpm run processing:local` or `processing:docker`.
- Config, not .env: `backend/config/config.<env>.ts`, `processing/config/infra_config_<env>.py`,
  `frontend|admin/.../environment.<env>.ts`, copied to gitignored live files by predev / `processing/scripts/sync-config.mjs`.
- Seed (wipes DB): `POST http://localhost:4000/system/seed/reset-lite`, header `X-Seed-Secret` =
  `SEED_RESET_SECRET` in `backend/config/config.development.ts`. Password for all seed users:
  `SEED_PASSWORD` in `backend/seed-data/seed-data.ts`. Logins: admin `ops@paathz.com`, employer
  `weiming.tan@example.com`, talent `jacqueline.deluna@example.com`.
- AI in dev defaults to Bedrock; the committed processing key is expired (open issue).
- Secrets: `secrets-manager/` (sops + age). Its `index.mjs` cannot parse the SSH alias remote: pass `--repo=Paathz-com/paathz-app`.

## Checks

- Lint: `pnpm run lint` (all workspaces). Prettier: `pnpm run format:fix` (changed ts/tsx only).
- Tests: `pnpm run test:backend | test:frontend | test:admin` (only what you changed);
  `pnpm run test:processing` (`uv run --frozen pytest`). E2E: `pnpm run test:e2e`.
- Build: `pnpm run build` (common, backend, frontend, admin). CI `pr-build-check.yml` builds only
  touched packages; a `common/` change builds all.
- Husky pre-commit runs `lint:fix`, `format:fix` and **`git add -A`**: it stages everything. Keep the tree clean before a commit.
- Baseline 2026-12-09 (main f62d74f26, `plans/2026-12-09-check-results.md`): lint + build PASS; ALL test suites already FAIL on main
  (backend 373/8335 in 32 min, frontend 3, admin 10, processing aborts on 3 files importing removed `ScoreApplicantInput`).
  Stale tests, not env. CI runs builds only: lint/test steps are commented out in `.github/workflows/deploy-*.yml`.
  So: judge a change by "no new failures vs this baseline", run only the test files you touched.
- Gotchas: shell default Node may be v26: run `fnm use` first. Processing venv lives at `processing/data/.venv`. Machine TZ is IST:
  one frontend test (`InterviewStatusCard`) assumes a fixed local time. Processing API takes ~35s to start.

## Conventions (rules a reviewer rejects on)

- **Reviewer (gordon):** before every review, read `~/.config/herdr-core/projects/paathz/reviewer-lessons.md` (bug classes from Pranav's PR reviews) and check the diff against each one.

- Branches: `<issue#>-<slug>`, `fix/<issue#>-<slug>`, `hotfix/<slug>`. Commits: Conventional,
  scope + issue ref, e.g. `fix(auth): #555 ...`.
- Every change logs a line in the touched package's `CHANGELOG.md` with ticket/PR ref, newest first.
  Repo-level work (`docs/`, `.github/`, `api-specs-bruno/`, root scripts) logs in root `CHANGELOG.md`.
- Any backend API created/changed: update its Bruno spec in `api-specs-bruno/backend/<domain>/` in the same change.
- Mongo/DocumentDB: UUID ids, no `$top`/`$bottom`/`$topN`/`$firstN`, no `$setWindowFields`/`$densify`/`$fill`.
- All UI labels via i18n; add only to `en.json` (`common/src/i18n/`). Admin is English-only.
- Imports at top; doc comments on files/functions; inline comments on major chunks; update nearby comments when logic changes.
- Python DB access via `MongoBaseModel`, never raw dict keys. Naming table in `agents.md` "Naming Conventions".
- Diagrams: diagram-design skill only, never hand-edited Mermaid (`docs/DIAGRAMS.md`).
- New runtime secret: five places (`agents.md` "Adding a NEW runtime secret").

## Decisions

- 2026-12-09: dev servers run one tab per module, apps native; only mongodb/redis/rabbitmq in Docker. Never background servers.
- 2026-12-09: community MinIO forks (e.g. `pgsty/*`) not approved by Pranav; replacement image needs his OK.
- 2026-12-09: Pranav picked Chainguard MinIO (`cgr.dev/chainguard/minio`) as the local S3 image, so a Chainguard rebuild counts as acceptable, not a community re-pack. Free tier serves `:latest` only.
