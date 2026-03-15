# Repository Guidelines

## Project Structure & Module Organization
This repository contains a Python backend in [src/incubatory/](/home/rkedjk/Git/incubatory/src/incubatory/) and a React frontend in [frontend/](/home/rkedjk/Git/incubatory/frontend/). Keep the top level clean, put backend code under [src/incubatory/](/home/rkedjk/Git/incubatory/src/incubatory/), frontend code under [frontend/src/](/home/rkedjk/Git/incubatory/frontend/src/), tests in [tests/](/home/rkedjk/Git/incubatory/tests/), and reusable sample data or static assets in [assets/](/home/rkedjk/Git/incubatory/assets/).

Use predictable paths:
- `src/incubatory/` for backend code and domain logic
- `frontend/src/` for React UI code
- `tests/` for Python unit and integration tests
- `assets/` for checked-in fixtures, screenshots, or examples

## Build, Test, and Development Commands
Keep the command set minimal and documented in [README.md](/home/rkedjk/Git/incubatory/README.md).

Backend baseline commands:
- `python -m venv .venv` creates a local virtual environment
- `source .venv/bin/activate` activates the environment
- `pip install -e '.[dev]'` installs backend dependencies
- `pytest` runs backend tests
- `ruff check .` runs linting
- `ruff format .` formats Python code

Frontend baseline commands:
- `cd frontend && npm install` installs UI dependencies
- `cd frontend && npm run dev` starts the Vite dev server
- `cd frontend && npm test` runs frontend tests
- `cd frontend && npm run build` builds the production bundle
- `./run-local.sh` starts the local dev contour on fixed ports `5173/8000`
- `./run-docker.sh` starts the Docker contour on fixed ports `5173/8000`

If you introduce a `Makefile`, `justfile`, or task runner, keep command names short and conventional.

## Coding Style & Naming Conventions
Follow PEP 8 with 4-space indentation in Python. In frontend code, use TypeScript with strict typing and React function components. Use `snake_case` for Python modules, files, functions, and variables; use `PascalCase` for React components and Python classes; and reserve `UPPER_SNAKE_CASE` for constants. Prefer small modules with explicit imports over large utility files.

Treat `KISS` as the primary engineering principle in this repository. Prefer the simplest design that solves the current problem cleanly, reduce moving parts, and avoid adding abstractions, tooling, or runtime modes unless they are clearly necessary.

Prefer mature, well-supported libraries over custom infrastructure when they clearly reduce implementation risk, maintenance cost, or edge-case handling. Do not build custom drag-and-drop, routing, popover positioning, form state, or similar interaction systems from scratch if a small, focused library solves the problem cleanly. Keep this pragmatic: add a dependency only when it is materially better than a small local implementation and fits the repository's simplicity goals.

Format Python with Ruff once changes are stable. Keep comments brief and explain intent, not mechanics.

## Testing Guidelines
Use `pytest` for backend tests and Vitest for frontend tests. Name Python test files `test_*.py` and mirror the source layout where possible.

Testing has lower priority than keeping the local app simple and runnable. Do not run or debug tests by default during normal implementation; only do that when the user explicitly asks for test work or when a test run is the most direct way to confirm a requested fix. Prefer validating that the server and UI start correctly before spending time on test failures.

## Commit & Pull Request Guidelines
Keep commit messages short, imperative, and specific, such as `Add batch preview validation` or `Build timeline overview`. Group related changes into one commit.

For large changes, commit and push once the work is stable so the remote stays current and reviewable. When repository structure, tooling, workflows, or contributor expectations change, update [AGENTS.md](/home/rkedjk/Git/incubatory/AGENTS.md) in the same branch. Pull requests should include a concise summary, linked issue if applicable, and test evidence; include screenshots only for UI-facing changes.
