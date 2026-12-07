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

The app uses a Supabase Postgres database. Development uses its own Supabase
project; never point local setup at production.

1. Copy `.env.example` to `.env.local` (gitignored).
2. In your Supabase **dev** project, open **Connect** and copy:
   - the **transaction pooler** string (port 6543) into `DATABASE_URL`,
   - the **session pooler** string (port 5432) into `DATABASE_URL_DIRECT`.
3. Keep `DATABASE_ENV=development`. The seed script refuses to run otherwise.

```bash
pnpm install
pnpm db:migrate   # create the tables
pnpm db:seed      # insert today's fake daily set (UTC); add -- --day YYYY-MM-DD for another day
pnpm dev
```

Then open http://localhost:3000. The seed data is clearly fake (`[FAKE BOSS]`,
`[PLACEHOLDER]` prompts) and must never be loaded into production.

Next.js collects anonymous build-tool telemetry by default. To opt out on your
machine, run `pnpm exec next telemetry disable` (CI sets
`NEXT_TELEMETRY_DISABLED=1`).

## Checks

Run all of these before merging into `main`:

```bash
pnpm format:check   # Prettier
pnpm lint           # ESLint, zero warnings allowed
pnpm typecheck      # next typegen + tsc --noEmit
pnpm test           # Vitest unit tests (database tests run on in-process PGlite)
pnpm pipeline:check # pipeline: ruff format --check, ruff check, pytest
pnpm check          # all of the above
```

End-to-end smoke tests need a migrated and seeded database for today and the
Playwright browser (a one-time download of about 170 MB):

```bash
pnpm exec playwright install chromium
pnpm test:e2e       # starts `next dev` on port 3100 unless a server is already running
```

GitHub Actions (`.github/workflows/ci.yml`) runs the same checks on every pull
request and every push to `main`, and the end-to-end tests against a throwaway
Postgres service container. CI uses no secrets and never touches Supabase.
