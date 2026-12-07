# WitCheck

WitCheck is a daily browser game platform. Its first game, **Turing Trap**, is a
two-minute daily run of five puzzle rounds against a rotating frontier AI model.
Start with [`CLAUDE.md`](CLAUDE.md) for the repository rules and
[`docs/`](docs/) for the product and engineering docs.

## Prerequisites

- Node.js 24 (see `.nvmrc`)
- pnpm 12 (`npm install -g pnpm@12.26.0`)
- [uv](https://docs.astral.sh/uv/) for the Python pipeline (see `pipeline/README.md`)

## Setup

```bash
pnpm install
pnpm dev
```

Then open http://localhost:3000.

Next.js collects anonymous build-tool telemetry by default. To opt out on your
machine, run `pnpm exec next telemetry disable` (CI sets
`NEXT_TELEMETRY_DISABLED=1`).

## Checks

Run all of these before merging into `main`:

```bash
pnpm format:check   # Prettier
pnpm lint           # ESLint, zero warnings allowed
pnpm typecheck      # next typegen + tsc --noEmit
pnpm test           # Vitest unit tests
pnpm pipeline:check # pipeline: ruff format --check, ruff check, pytest
pnpm check          # all of the above
```

GitHub Actions (`.github/workflows/ci.yml`) runs the same checks on every pull
request and every push to `main`. CI uses no secrets.
