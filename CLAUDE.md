# CLAUDE.md — workshop root

Shared guidance for this **Claude Code Workshop** monorepo. This file is intentionally generic and
applies to **all** projects. Each project has its **own** `CLAUDE.md` with project-specific
details — read that when working inside a project.

## Repository model

- Projects live under `week-*/<project>/` and are **self-contained** (own `package.json`, lockfile,
  tests, docs, `.env`, deploy config). A project can be built/tested/run on its own (and
  sparse-checked-out alone — see the root `README.md`).
- **Shared Claude/agent artifacts stay at the repo root** so every project reuses them: `.claude/`
  (settings/permissions), `.agents/skills/` + `skills-lock.json` (agent skills), and this file.
- **`.github/workflows/` must live at the repo root** (GitHub requirement). Each workflow is scoped
  to a project via `working-directory` / `cache-dependency-path`; add a job per project as the repo
  grows.

## Where to work

- To work on a project, `cd week-*/<project>/` and follow **that project's `CLAUDE.md` + `README.md`**.
- Current projects: **`week-3/nutrition-app`** (see its [`CLAUDE.md`](./week-3/nutrition-app/CLAUDE.md)).

## Conventions for every project

1. **Keep the project self-contained.** Nothing project-specific belongs at the repo root — code,
   tests, docs, prompts, env, and deploy config live under the project folder. Only shared
   Claude/agent tooling and root-required infra (`.github`) stay at the root.
2. **Definition of done** (per project): a change updates **code + docs + tests together** —
   the project's `README.md` and `CLAUDE.md`, its `docs/` site (a dated decision log + index link),
   and the relevant unit/integration/e2e tests. Keep docs in sync with code.
3. **Multi-platform features** ship to every platform the project targets (or the gap is documented).
4. **Docs site:** the root [`docs/`](./docs/index.md) is the workshop landing site and links to each
   project's docs (which link back). Add new projects to the root `README.md` and `docs/index.md`.

## Adding a new project

1. Create `week-N/<project>/` with its own `package.json`, `.gitignore`, `README.md`, `CLAUDE.md`,
   and `docs/`.
2. Link it from the root `README.md` table and `docs/index.md`.
3. If it needs CI/Pages, add a job to the root `.github/workflows/*` scoped to its path.
