# ROADMAP.md

Each milestone ends with something playable or verifiable. Check items off as they land.

## M0 — Foundations
- [ ] Register domain and social handles (WitCheck; fallback e.g. PlayWitCheck.com). Trademark search EU/US.
- [x] Scaffold Next.js (TypeScript, Tailwind, shadcn/ui), lint, typecheck, test setup.
- [x] Postgres + migrations for the schema in `ARCHITECTURE.md` (verified on PGlite and Postgres 17 in CI, and applied and seeded on the Supabase dev project).
- [x] UTC date helper + tests (day boundary, time zones).

## M1 — Pilot (decide the round lineup)
- [ ] Puzzle generators: gears/levers/pulleys (SVG + answer), shell-game sequences, grid rules.
- [ ] ~20 candidates per category, incl. hand-written altered classics.
- [ ] Model test pack + import: manual chat testing (3 fresh chats per puzzle per model), then parse, grade, aggregate in the pipeline. The Batch API run now exists for Haiku 5.5 (DECISIONS 2026-12-16).
- [ ] 20–30 human playtesters on the same set (hidden `/pilot` route on a Vercel preview).
- [ ] Pilot report: human vs bot pass rate per category.
- [ ] Keep categories with human − bot gap ≥ ~20 points vs weekend models.
- [ ] After the model chats: tighter physics diagrams (UX review R1: crop the viewBox, move the "bolted" label). Not before, so players and models keep seeing the same picture during the pilot.
- [ ] When reading the pilot report: the shell game (Ready start, arcs) and grid options (three across) got easier for humans after the owner's playtest, while models saw the same frames.

## M2 — Playable daily game
- [x] `/play` with 5 rounds from `daily_sets`, no answers in the payload.
- [x] `POST /api/submit` with grading, one-submission-per-round, rate limiting.
- [x] Results screen with bot pass rate, modal wrong answer, raw response reveal.
- [x] Anonymous player cookie, streaks, record vs boss.
- [x] Scoring rule (round 5 double, par = expected score) in `lib/scoring`.
- [x] `pnpm daily:schedule` builds days from approved puzzles (fake bot runs in dev until real results exist).

## M3 — Social and credibility
- [x] Share card image (`next/og`) + text version, public `/s/<share id>` page with a random share ID.
- [x] Humans vs AI all-time counter + live tug-of-war (polling `/api/stats` every 20 s).
- [x] Rules of Engagement page generated from the stored run records.
- [x] Boss roster: your records, humanity's win rate per boss, your weekly rank (a named leaderboard waits for sign-in).

## M4 — Operations
- [ ] Weekly pipeline end to end with validation script and human review step.
- [ ] Publish one week ahead with a buffer.
- [x] Alert if the next day has no published set (daily GitHub Actions job, LAUNCH §3).
- [x] Puzzle dispute/report button and review queue (`/feedback`, `pnpm feedback`).
- [x] Launch hardening: shared Postgres rate limits, least-privilege `witcheck_app` role, par required to publish (`daily:set-par`), `pilot:exclude`, security headers, `docs/LAUNCH.md`.

## Later
- [ ] Optional sign-in that adopts anonymous history.
- [ ] Interactive learn-by-playing round with bot replay.
- [ ] "Yesterday's best AI fail" content.
- [ ] More games under WitCheck.
