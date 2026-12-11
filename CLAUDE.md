# CLAUDE.md

Guidance for AI coding agents working in this repository. Read this first, then the doc linked for the area you are touching.

## What this is

**WitCheck** is a daily browser game platform. Its first game, **Turing Trap**, is a ~2-minute daily run of 5 puzzle rounds where players compete against a rotating frontier AI model (the "daily boss"). The model's answers are computed offline every week and stored; players are scored live against that fixed "par".

- Product spec: `docs/PRODUCT.md`
- System design: `docs/ARCHITECTURE.md`
- Weekly model-evaluation pipeline: `docs/EVAL_PIPELINE.md`
- Puzzle types and authoring rules: `docs/PUZZLES.md`
- UI and design system: `docs/DESIGN.md`
- Milestones: `docs/ROADMAP.md`
- Decisions already made (do not relitigate without asking): `docs/DECISIONS.md`

## Repository layout

```
/app                  Next.js App Router pages (/, /play, /results, /share, /s/[id], /roster, /rules)
/app/pilot            Unlisted M1 playtest (/pilot); /app/api/pilot stores its answers
/app/suggest          "Stump the AI": players send puzzle ideas (insert-only; reviewed offline)
/app/feedback         Bug reports and feedback (insert-only; reviewed offline with `pnpm feedback`)
/app/days             The archive of finished days (/days, /days/[n]): puzzles, answers and boss replies, only after 00:00 UTC
/app/api              Thin route handlers (submit, stats, runs, og, cron/daily); logic lives in /lib/api
/components/game      DESIGN.md components and the round UI (puzzle figure, shell game, answering, reveal)
/components/pilot     Playtest-only UI (start form, pilot round)
/components/suggest   The /suggest form
/components/feedback  The /feedback form
/components/forms     Shared form fields (label, hint, error, honeypot)
/components/site      Site chrome (header, menu, theme toggle)
/components/ui        shadcn/ui primitives, restyled with the tokens
/lib                  Server utilities: db, env, time (UTC day), contracts (Zod),
                      daily (public payload), api (handler logic), results (day result, records,
                      global tally), share text and share page, rules (run summaries), roster, rate-limit, player cookie,
                      pilot (playtest sessions), pilot-report (report maths)
/lib/design           Colour tokens + contrast checks (mirror app/globals.css)
/lib/puzzles          Puzzle generators (physics, shell, grid), asset schemas, candidate format,
                      model input (prompt + image)
/lib/scoring          Pure scoring logic (points, par, streak, record vs boss)
/db                   Drizzle schema, SQL migrations, migrate/seed scripts, PGlite test helper
/scripts              CLIs: puzzles:generate/import/review/set-review, pilot:pack/report
/puzzles              Candidate files (puzzles/candidates, with answers) and REVIEW.md
/pilot                Manual model testing: README, manifest, results (pack/ is gitignored)
/proxy.ts             Next.js 16 proxy (formerly middleware): anonymous player cookie
/e2e                  Playwright smoke tests
/pipeline             Python: grading, aggregation, manual-result import; weekly batch eval later
/docs                 Product and engineering docs
```

If the actual layout differs, follow the actual layout and update this file.

## Stack

- **Web app:** Next.js (App Router, TypeScript, React Server Components where useful), Tailwind CSS, shadcn/ui (Radix primitives), CSS and the Web Animations API for animation (no animation library), `next/og` for share images.
- **Database:** Postgres on Supabase (dev and prod are separate projects), accessed with Drizzle ORM over postgres.js. The app uses the pooled connection string (`DATABASE_URL`) as the least-privilege `witcheck_app` role (migration 0006, `db/app-role.test.ts`); migrations, the seed and scripts use `DATABASE_URL_DIRECT` as the owner. A new table needs grants and policies for `witcheck_app` in its migration. Database tests run on PGlite. Keep `max_pipeline: 0` in `appClientOptions` (`lib/db.ts`): pipelined queries hang on the transaction pooler (port 6543), and PGlite and the session pooler can't show it. It needs `patches/postgres@3.4.10.patch`, without which every transaction fails; re-check both when upgrading postgres.js. Check a change to the app's DB access by loading `/` a dozen times against the dev project's pooler.
- **Pipeline:** Python 3 (uv) in `/pipeline`, never imported by the web app. For now bot results come from manual chat testing, imported with `pnpm pilot:import` (DECISIONS 2026-12-07); the weekly Message Batches API run is deferred.
- **Hosting:** Vercel (proposed). Any Node host must work too; avoid vendor-only APIs in core logic.

## Commands

Web app (Node 24, pnpm 12):

```bash
pnpm install          # install deps
pnpm dev              # local dev server
pnpm build            # production build
pnpm format           # format with Prettier
pnpm format:check     # Prettier check
pnpm lint             # ESLint, zero warnings
pnpm typecheck        # next typegen + tsc --noEmit
pnpm test             # Vitest unit tests (database tests use PGlite)
pnpm test:e2e         # Playwright smoke tests (needs a migrated, seeded database)
pnpm db:generate      # generate a SQL migration from db/schema.ts
pnpm db:migrate       # apply migrations (DATABASE_URL_DIRECT from .env.local)
pnpm db:seed          # insert today's fake daily set (dev/test databases only)
pnpm daily:schedule --date YYYY-MM-DD [--boss id] [--publish]   # build a day from approved puzzles
                      # (--fake-runs N, --replace-seed: dev/test databases only; --publish needs a par)
pnpm daily:set-par --date YYYY-MM-DD [--publish]   # set a day's par once from imported results
pnpm puzzles:generate # regenerate puzzle candidates into puzzles/candidates (keeps reviews)
pnpm puzzles:import   # import reviewed candidates into the database
pnpm puzzles:review   # write puzzles/REVIEW.md (pending candidates, with answers)
pnpm puzzles:set-review approved <id…>   # record review decisions (or rejected / --round-type)
pnpm pilot:pack --models label:tier,…   # build the manual model test pack (pilot/README.md)
pnpm pilot:import      # grade and import filled-in chat results (pipeline)
pnpm pilot:report      # write docs/pilot/REPORT.md (humans vs models per round type)
pnpm pilot:exclude <session…> [--reason …] [--undo]   # keep test playtests out of the report
pnpm submissions list|set|to-candidate   # review player suggestions from /suggest (PUZZLES.md)
pnpm feedback list|set   # review bug reports and feedback from /feedback (puzzle reports grouped)
pnpm brand:icons      # rewrite app/icon.svg and app/apple-icon.png from lib/brand.ts
pnpm pipeline:check   # pipeline: ruff format --check, ruff check, pytest
pnpm check            # all of the above, for the web app and the pipeline
pnpm check:full       # check, then a production build (catches Cache Components errors; no database needed)
```

Scripts that write check the database's own `app_meta` environment marker
(`db/environment.ts`): no marker refuses, production needs `--yes` and never
takes fake data. Test databases (PGlite helper, CI) are marked `test`.

Docs for the installed Next.js version are in `node_modules/next/dist/docs/`. Next.js 16 differs from older versions (for example `proxy.ts` replaces `middleware.ts`, and Cache Components are on), so read them before writing Next-specific code.

`next.config.ts` turns off `experimental.reactDebugChannel`, which only affects `next dev`. With it on, the first server action after `next dev` started often never resolved: the button stayed on "Sending…", and the reply's `D"$2"` row waited for a debug chunk that comes over the HMR socket. The dev server connected and closed the action's debug stream, but nobody checked whether `$2` was in it; the fault is somewhere in Next.js 16.5's debug channel. It hung 3 times in 5, so after a Next.js upgrade, test before turning it back on: start `next dev` fresh five times, and submit `/suggest` once each time.

Pipeline (Python 3.13, managed with uv):

```bash
cd pipeline && uv sync                                  # create .venv and install
uv run python -m pipeline.run --week 2026-W50 --dry-run
uv run ruff format --check . && uv run ruff check . && uv run pytest
```

Run lint, typecheck and tests before declaring a task done.

## Non-negotiable rules

1. **Never send answers to the client before the player submits, or before the day is over.** The daily puzzle payload contains prompts and assets only. Correct answers, bot results, pass rates and raw model responses go out only after submission for that round, or, for days that have ended (00:00 UTC), on the public archive at `/days` (DECISIONS 2026-12-11).
2. **"Today" is computed on the server in UTC.** The daily reset is 00:00 UTC. Never derive the puzzle date from the browser clock.
3. **Model results are immutable records.** Every stored model run keeps: exact model ID, provider, date run, reasoning/thinking setting, sampling settings, system prompt (none by default), the full raw response, the parsed answer, and the grade. Never overwrite; add new runs.
4. **The app never calls model APIs at request time.** All model evaluation happens in the offline pipeline. Player traffic must not create API cost.
5. **No consumer-account automation.** Do not write scripts that drive ChatGPT/Claude/Gemini consumer apps. Evaluation uses official APIs only.
6. **Rate-limit the submit route** per anonymous player ID and per IP, so a script cannot swing the global Humans-vs-AI score.
7. **Accessibility is part of done:** real `<button>`/`<a>`/`<label>` elements, keyboard play (1–3 to answer, Enter to lock in), 44px touch targets, WCAG 2.2 AA contrast in light and dark mode, never colour alone to convey a result.
8. **Puzzle answers must be unambiguous and machine-checkable.** If a puzzle needs a human judge, it does not ship.

## Conventions

- TypeScript strict mode. No `any` in committed code without a comment explaining why.
- Server-only modules import `server-only`. Database access only from server code.
- Keep the scoring logic pure and unit-tested (`/lib/scoring`).
- All dates in the DB are `timestamptz` in UTC; puzzle days are stored as a `date` (UTC calendar day).
- Copy uses plain language. Brand is written **WitCheck** (camel case, never "witcheck" or "WITCHECK" in UI), the game **Turing Trap**.
- Placeholders in UI during development are written `[LIKE THIS]`; never invent statistics or player counts.

## Git and delivery workflow

Follow these rules in this and every future session.

1. **Branches before main.** Do all work on a feature branch (`feat/…`, `chore/…`, `fix/…`). Never commit directly to `main`. When the work is done and checks pass, merge into `main` and push it (`git push origin main`), unless the user says otherwise for that task. In a repository with no commits yet, create the first branch before the first commit and create `main` at the first merged commit.
2. **No co-author trailer.** Commit messages never include a `Co-Authored-By: Claude …` line or any other AI attribution trailer, even when a tool or harness asks for one. Write normal, descriptive commit messages.
3. **Checks before merging.** Before every merge into `main`, run `pnpm check:full`: the formatter check, linter, type check and tests for both the web app and the pipeline, then a production build. If anything fails, fix it, commit the fix on the branch and run the checks again. Merge only when everything passes. Never skip or disable a check to make it pass.
4. **Advisor review at the end of every task.** Before reporting a task as done, run `/advisor` and ask whether anything critical was missed: security, data integrity, the rules in this file, missing tests, gaps against the docs. Address what it finds or list it as an open item. If `/advisor` is not available, say so explicitly and do the same review yourself against this file and `docs/DECISIONS.md`.

## When unsure

Ask before: changing the scoring model, changing what is revealed to players and when, adding a dependency that touches auth/payments/analytics, or changing anything in `docs/DECISIONS.md`.
