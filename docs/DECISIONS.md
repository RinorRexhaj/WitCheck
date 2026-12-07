# DECISIONS.md

Decisions made so far, with the reason. Add new entries at the top. Agents: do not change these without asking.

| Date | Decision | Why |
|---|---|---|
| 2026-12-07 | Grid puzzles render on a **fixed white card in both themes** with a palette where every colour is at least 3:1 against an empty cell | Players and models must see the same picture; in dark mode some colours were indistinguishable from empty cells. |
| 2026-12-07 | **Playtests run on an unlisted `/pilot` route** (noindex): an anonymous session of up to 20 approved puzzles, 5 per round type, at an unguessable URL. Answers and times are stored; whether each answer was right is **never shown**, only the total at the end | Lets 20–30 testers play the real puzzle UI with no accounts, while keeping answers from spreading between testers. Shell games play once (slower under reduced motion). |
| 2026-12-07 | **For now, bot results come from manual testing in regular chat apps**: the project owner runs **3 fresh chats per puzzle per model** (memory off) with a fixed minimal prompt and pastes the raw replies back. This replaces the weekly Batch API run as the primary source for the M1 pilot; the Batch API pipeline is deferred, not dropped. | Chosen by the project owner. No API account or spend is needed to choose the round lineup. Known limits: chat apps add their own system prompt and may change model versions silently, so pilot results guide category choices and are not a published benchmark. Testing by hand is not the automation of consumer apps that rule 5 forbids. |
| 2026-12-07 | Manual runs are still **immutable, fully described `model_runs`** (rule 3): `source = manual_chat`, and `settings` records the chat app, the model name as shown, any settings shown, memory off and the system prompt as "app default (unknown)"; all runs of one tester label share the model ID `manual:<label>`; a model ID the app showed is kept in `settings.model_id_shown` as tester-reported, and `model_id_verified` stays false for manual runs | Keeps one results path for the game and the Rules of Engagement page, while saying exactly how each result was obtained. |
| 2026-12-07 | Puzzle **assets are validated per round type against a strict allowlist**, and tests check that no asset carries the answer | Assets reach the browser before submission; nothing may leak the answer through them (rule 1). |
| 2026-12-07 | Puzzles are **generated in TypeScript** (`/lib/puzzles`), seeded and deterministic; the SVG players see and the PNG models see come from one render, and every answer is checked by an independent solver in tests | One source for both audiences; rule 8 (machine-checkable answers). |
| 2026-12-07 | Submit is rate-limited through a **`RateLimiter` interface** with an **in-memory fixed-window** implementation (10/min per player, 30/min per hashed IP); the IP is only read behind a trusted proxy (`TRUSTED_PROXY=vercel`) | Enough for development and tests and easy to swap. In-memory limits are per server instance, so a shared store (Postgres or Upstash) is required before launch. |
| 2026-12-07 | Anonymous player cookie `wc_pid` issued in **`proxy.ts`** (Next.js 16's name for middleware); the `players` row is created on first submit | Page views never write to the database; the cookie ID works like a password, so it never goes into URLs or share images. |
| 2026-12-07 | The daily payload is built by **picking public fields explicitly** and validated by a **strict Zod schema**; a type-level test and an end-to-end test check that no answer or bot data reaches the page | CLAUDE.md rule 1, enforced in three independent places. |
| 2026-12-07 | `counters` store **raw answer tallies** (correct / wrong, all-time and per UTC day) for now | How rounds map onto the "Humans vs AI" headline depends on the scoring rule, which is still open. |
| 2026-12-07 | Light/dark theme with a **small inline head script and toggle**, no next-themes | Follows the Next.js 16 "preventing flash" guide; one less dependency. |
| 2026-12-07 | **Postgres on Supabase** for dev and prod, as **two separate projects**; no local database and no Docker | Chosen by the project owner. The seed script refuses to run unless `DATABASE_ENV` is `development` or `test`. |
| 2026-12-07 | Data access with **Drizzle ORM 0.45 + postgres.js 3.4** over the Supabase pooler (`prepare: false`); no supabase-js | Typed schema and plain SQL migrations; real transactions for submit; no answer data exposed over Supabase's REST API; works with PGlite in tests. postgres.js 4.x was five weeks old, and Drizzle 0.45 targets 3.x. |
| 2026-12-07 | Database tests run on **PGlite** (in-process Postgres) | Constraint, trigger and seed tests run before every merge and in CI without Docker or secrets. |
| 2026-12-07 | **Row-level security on every table**, with no policies, and the Supabase API roles' table grants revoked | Supabase's Data API exposes `public` tables with a public key; answer keys and bot data must never be readable that way. The app connects as the table owner. |
| 2026-12-07 | `daily_sets.puzzle_ids uuid[5]` replaced by a **`daily_set_rounds`** join table; new **`models`** table; `daily_sets.game_number` | Postgres can't enforce array length or foreign keys on array elements; the join table gives round order and a target for the submissions FK. The boss card needs a display name and tier; "Turing Trap #N" needs a number. |
| 2026-12-07 | **`model_runs` are append-only**, enforced by a trigger; runs record `input_hash` and `parse_status` (`is_correct` is null when unparseable) | CLAUDE.md rule 3 (immutable records) and EVAL_PIPELINE steps 2 and 4 (input hash; unparseable answers are flagged, not counted wrong). |
| 2026-12-07 | Pipeline is a **uv-managed Python 3.13 package** (`src/pipeline`, `uv.lock`) with **ruff** (lint + format) and **pytest** | One tool for the interpreter, dependencies and lockfile; ruff replaces flake8, isort and black. |
| 2026-12-07 | **Next.js 16.5 + React 19.3** with **Cache Components on** (the 16.5 template default); Tailwind CSS 4.3 through the Turbopack loader | Pages are dynamic by default and reading the clock or the database outside `<Suspense>` fails the build, which guards the server-side UTC "today" rule. |
| 2026-12-07 | **TypeScript 6.0.3**, not 7.0 | typescript-eslint 8.74 and eslint-config-next 16.5 support only TypeScript below 6.1. |
| 2026-12-07 | **ESLint 10** with eslint-config-next 16.5 | ESLint 9 is end-of-life and Next.js supports ESLint 10 since 16.4; three plugins' outdated `eslint <= 9` peer ranges are allowed explicitly in `pnpm-workspace.yaml`. |
| 2026-12-07 | **pnpm 12**, pinned with `packageManager`; exact dependency versions | One lockfile and reproducible installs locally and in CI. |
| 2026-12-07 | **Prettier** (with Tailwind class sorting) formats; **ESLint** lints | ESLint is needed for the Next.js and jsx-a11y rules; Prettier sorts Tailwind classes, which Biome does not. |
| 2026-12-07 | **shadcn/ui on Radix primitives**, adding only components we use | CLAUDE.md specifies Radix; game components are custom and built on the DESIGN.md tokens. |
| 2026-12-06 | Platform name **WitCheck**; first game **Turing Trap** | "Still Human" clashed with an existing App Store entertainment app with a similar concept; "Cogito" with an AI lab's model family; "Hunch" with an existing daily puzzle game. WitCheck had no clash found in a first web and App Store search (domain and trademark still to verify). |
| 2026-12-06 | Write the brand as **WitCheck** (camel case) | Lowercase "witcheck" can be read as "witch-eck". |
| 2026-12-06 | Web app in **Next.js** with route handlers as the backend | One app for pages, answer checking and share images. |
| 2026-12-06 | Model evaluation is a **separate offline Python pipeline** writing to the shared DB | Different cadence and failure modes; the site must not depend on it at request time. |
| 2026-12-06 | Model results are generated **weekly ahead of time** via the **Batch API** and uploaded before the week starts | Cost does not scale with players; ~50% batch discount; buffer against failures. |
| 2026-12-06 | **No automation of consumer chat accounts** for evaluation | Against consumer terms, not reproducible, no control over model version or settings. |
| 2026-12-06 | **Multiple runs per puzzle** (adaptive 3 → 10), results shown as a pass rate | One sample can't distinguish "usually fails" from a coin flip; protects against "rigged" claims. |
| 2026-12-06 | Run flagships at their **default reasoning setting** and publish settings | Nerfing models to make them fail destroys credibility. |
| 2026-12-06 | Answers are **never sent to the client before submission** | Prevents reading answers in dev tools. |
| 2026-12-06 | Daily reset at **00:00 UTC**, computed on the server | Same puzzle for everyone. |
| 2026-12-06 | Cut abductive, self-referential, sarcasm and hallucination-detector rounds | Models are strong there or answers are arguable. |
| 2026-12-06 | Lean toward visual rounds (physics, shell game) | Where the human edge is largest and most durable. |
| 2026-12-06 | Home screen: boss + Humans vs AI score + Play above the fold; quote, your stats, game stats below; empty state for new players | Fast path to play; avoid showing zeros. |
| 2026-12-06 | Daily quotes must carry a verified source | Misattributed quotes would be called out by the core audience. |

## Open questions

- Round 5 scoring weight and the exact par rule.
- Rate-limit backend (a shared store is needed before launch; the in-memory limiter is per instance).
- Domain choice once availability is confirmed.
- Lineup of boss models per weekday.
