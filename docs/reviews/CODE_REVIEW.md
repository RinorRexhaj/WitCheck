# Code review: WitCheck / Turing Trap (pre-launch)

Reviewed on 2026-12-08 at `660d583` (main). This is an independent review of code quality and correctness.

- **Security** (rate limits, abuse) is covered in `docs/reviews/SECURITY_REVIEW.md`. This report points there instead of repeating it.
- **Nothing was changed.** This file is the only output.

## 1. Summary

The codebase is in good shape for its stage.

- **The core rules are enforced and tested in several places:** no answers before submit, the UTC day from the server, immutable runs, and a par that never changes.
- **The scoring maths** in `lib/scoring` matches DECISIONS, including the half-down rounding edge cases.
- **The submit transaction is well designed:** a per-player advisory lock, the primary key as the one-answer guard, and an idempotent day result.
- **`pnpm check` is clean.** Prettier passes. ESLint passes with zero warnings, and there are no `eslint-disable`, `@ts-ignore` or `any` anywhere. `tsc` passes. All 321 Vitest tests and 48 pytest tests pass.

The problems are at the edges:

- a pipeline grading bug that would write wrong, immutable records;
- a shell-game flow that can leave a player stuck, because Cache Components keep `/play` alive when you leave it;
- lock contention in submit that will cap throughput at the midnight spike;
- the reveal and the share card disagreeing about the boss;
- per-request query costs that grow with history.

### Top 5

1. **H1: The answer parser misreads "a" as option A.** "My final answer is a tie…" is graded as option **A** (verified). Runs are immutable, so fix this before the first real `pilot:import`.
2. **H2: A shell-game round can become unplayable.** Quit during the shuffle and come back via Play, and the round shows no Ready button and its answers never unlock. Next 16's `<Activity>` keeps the route's state, but the animation loop dies while hidden.
3. **H3: Submit queues every answer behind the same counter rows.** It holds row locks on the global counter rows for the rest of its transaction, so all submits with the same outcome run one at a time. That is a throughput ceiling at 00:00 UTC.
4. **M1: The reveal and the share squares disagree about the boss.** The reveal judges "the boss got it" against *all* runs; the share squares and results use *graded* runs. With refusals, they contradict each other.
5. **M2: The importer doesn't enforce the 2026-12-07 freeze.** The documented `daily:set-par` workflow also contradicts the freeze as it is worded.

### Counts

| Severity | Count |
|---|---|
| High | 3 |
| Medium | 6 |
| Low | 14 |
| Nit | 9 |

### Not reviewed in depth

- the pilot flow (`app/pilot`, `lib/pilot*`, `pilot-report`);
- most of `scripts/`;
- the puzzle generators in `lib/puzzles`;
- `lib/env.ts`;
- rate-limit internals (security review);
- migrations 0000–0006, beyond what the tests exercise.

I did not run `pnpm build` or Playwright. Other sessions share this working folder and its `.next` directory.

---

## 2. Findings

**Verified** means I ran a test or a script. **From reading** means code inspection only, sometimes checked against the Next 16 docs in `node_modules/next/dist/docs`.

Effort: **S** is under an hour, **M** is half a day, **L** is more than a day.

### High

#### H1. The answer parser turns the article "a" into option A

- **Where:** `pipeline/src/pipeline/grading.py:17-20`
- **Problem:** `_FINAL` matches `final answer is` followed by any single letter that isn't followed by another letter. It matches case-insensitively, then upper-cases the letter.
- **Scenario** (real output of `parse_answer` with keys A, B and C):

  | Reply | Result | Note |
  |---|---|---|
  | `"My final answer is a tie between B and C."` | `parsed, A` | wrong |
  | `"Final answer: a"` | `A` | fine |
  | `"Final answer: I would say B"` | `unparseable` | safe, but loses a clear answer |

- **Impact:**
  - `model_runs` is append-only (trigger), so a mis-graded run can't be corrected in place.
  - It moves `model_results`, and through it a par that never changes once set.
  - The pilot result files are still empty templates (0 hits in `pilot/results` today). The window to fix this is before the first import.
- **Verified:** I ran the parser on these strings.
- **Fix (S):**
  - Require the letter to be upper case, or to be followed by end of line, `)`, `.`, `*` or `,`. Reject `a` or `an` when a word follows.
  - Treat a final-answer clause that names two options as unparseable.
  - Plan a regrade path for a future parser fix that keeps rule 3: a superseding run row, or a `grading_version` column.

#### H2. A shell-game round becomes unplayable after leaving mid-shuffle

- **Where:**
  - `components/game/shell-game.tsx:95-153`: the `play()` loop;
  - `components/game/shell-game.tsx:44-54`: `run()` calls `commitStyles()` after `finished`;
  - `components/game/choice-form.tsx:85-91`: answers unlock only on a `SHELL_DONE_EVENT` received while subscribed.
- **Problem:** `cacheComponents` is on, so a client navigation away from `/play` doesn't unmount it. Next hides it with `<Activity mode="hidden">`, which means `display: none`.
  - React state is kept, and effects are cleaned up and re-run when the route is shown again.
  - A `<Link>` back to `/play` restores that same tree. See `node_modules/next/dist/docs/.../cacheComponents.md` ("Navigation with Activity") and `guides/preserving-ui-state.md`.
  - `ShellGame`'s async `play()` loop has no cancellation and keeps running while the route is hidden.
  - Its next `commitStyles()` runs on a `display: none` element. Per the Web Animations spec, that throws `InvalidStateError` because the element isn't rendered. The loop dies as an unhandled rejection, with `phase` stuck at `"playing"`.
  - If the loop instead finishes while hidden (the last rest on a day without a half turn), `SHELL_DONE_EVENT` fires while `ChoiceForm`'s listener is detached, and the event is lost.
- **Scenario:**
  1. On the shell round, press Ready.
  2. During the swaps, press the X (Quit), a `<Link href="/">`.
  3. On home, press "Continue today's rounds".
  4. `/play` reappears with `phase = "playing"`: no Ready button, the cups don't move, and `ChoiceForm.ready` is still false.
  5. The answers stay disabled, "Answers unlock when the cups stop moving" stays on screen, and only a full reload recovers.
- **From reading**, against the Next 16 docs. Not reproduced in a browser.
- **Fix (S):**
  - Reset the game when it is hidden. A `useLayoutEffect` cleanup (the pattern in `preserving-ui-state.md`) can abort the loop with an `AbortController` checked after every `await`, cancel in-flight `Animation`s, and reset `phase` to `"ready"`, the cup positions and `slotOf`.
  - Skip `commitStyles` when `!el.isConnected || !el.checkVisibility()`.
  - Put `{ round }` in the event detail so a stray event can't unlock another round.
  - Alternatively, key `/play`'s content by `useRouter().bfcacheId`.
- **Related:** the rest of `/play` is also restored on a push: a rate-limit alert, `sending` or `leaving` state. It is harmless today, but the same reset decides it.

#### H3. Submit serialises on the global counter rows

- **Where:** `lib/api/submit.ts:127-150` and `db/day-result.ts:42-53`
- **Problem:**
  - `incrementCounters` upserts `answers:<outcome>` and `day:<D>:<outcome>` right after the insert.
  - Those row locks are held until commit. That covers `recordDayResult` (a select, and possibly an insert, a counter upsert and a share insert) and the `model_results` read.
  - Every concurrent submit with the same outcome queues on the same two rows.
- **Scenario:** Assume about 5–15 ms per round trip from a serverless function to the Supabase pooler, and 3–6 round trips with the lock held.
  - Each submit holds the lock for about 20–80 ms.
  - That caps the game at about 12–50 graded answers per second per outcome.
  - A daily game peaks at 00:00 UTC, and a viral share concentrates traffic further.
- **From reading.** It needs a load test on real Postgres; PGlite has a single connection.
- **Fix:**
  - **(S)** Move the counter upserts to the last statements before commit, after the `model_results` read. The lock order is unchanged, so there's no new deadlock risk.
  - **(M)** Later, use sharded counter rows (`answers:correct:<0..15>`, summed on read), or derive tallies from `submissions` asynchronously.

### Medium

#### M1. The reveal and the share card disagree on whether the boss solved a round

- **Where:**
  - `components/game/round-reveal.tsx:29-36`: `duelLine` uses `correct * 2 > runs`;
  - `components/game/round-reveal.tsx:129-131`: "x of runs right";
  - compared with `lib/results.ts:70-72`: `botSolved` uses `correct * 2 > graded`;
  - and `app/results/page.tsx:153-160`: "correct / graded".
- **Problem:** `SubmitResponse.bot` carries only `runs`, `correct` and `modalWrongAnswer`. Without unparseable and refused counts, the client can't apply DECISIONS' pass rate, which is correct ÷ graded runs.
- **Scenario:** The boss has 3 runs: 1 correct and 2 refused.

  | Where | What it says |
  |---|---|
  | Reveal | "1 of 3 runs right" and "You beat it on this one" (or "You both missed this one" if the player was wrong) |
  | Results | "1 / 1" |
  | Boss's share square | filled (solved) |

- **From reading.**
- **Fix (S):**
  - Add `graded` (or `unparseable` and `refused`) to `SubmitResponse` and its Zod contract.
  - Move `botSolved` into a client-safe module such as `lib/scoring`, and use it in `duelLine` and the pips.
  - Show "x of graded runs" everywhere.

#### M2. The importer doesn't enforce the freeze, and the freeze as written contradicts the set-par workflow

- **Where:**
  - `pipeline/src/pipeline/manual_import.py:87-123` and `pipeline/src/pipeline/manual/store.py`: no check against `daily_set_rounds` or `daily_sets.bot_par`;
  - `db/schedule.ts:374-376`: the error tells the owner to "Schedule it unpublished, import the results, then run pnpm daily:set-par";
  - DECISIONS 2026-12-07: "No new bot runs are imported for puzzles already in a scheduled day".
- **Problem:**
  - The rule exists only as an agreement, and the documented workflow requires importing runs for puzzles that are already scheduled.
  - The real hazard is narrower: a run imported **after** the par is set recomputes `model_results`, so the reveal, results and share squares stop matching the frozen par.
- **Scenario:**
  - A late chat result is imported for a puzzle on a day whose par is set.
  - The par stays at 3, but that round's pass rate and the share squares change.
  - That includes OG cards already served `immutable`.
- **From reading.** I grepped both pipeline modules for `daily`; there is no guard.
- **Fix (S):**
  - In `import_runs`, refuse (or skip with a warning) a run whose puzzle sits on a day with `bot_par IS NOT NULL` where that model is the day's boss.
  - Reword the DECISIONS row to "after the par is set". That's the owner's call.
  - Add a pytest that uses a fake store.

#### M3. `loadGlobalTally` scans every day counter on every poll

- **Where:**
  - `lib/results.ts:280-305`;
  - called from `lib/api/stats.ts:26`, `lib/home.ts:57`, `lib/my-day.ts:39` and `lib/share-page.ts:39`.
- **Problem:**
  - `where key like '%days:%'` has a leading wildcard, so the primary key can't be used. It reads every row of `counters`, which grows by about 4 rows a day.
  - A JavaScript regex then runs over all of them for `daysHumansWon`.
  - `/api/stats` and `loadSharedResult` don't use `daysHumansWon`; they need 2–4 fixed keys.
- **Scenario:** After a year, each read takes about 1,500 rows to use about 4. That happens on each `/api/stats` cache miss, each home view, each results view and each `/s/<id>` view.
- **From reading.**
- **Fix (S):**
  - Split it into `loadDayTally(db, day)`, an exact-key `inArray`, and `loadDaysHumansWon(db)` for the home page only.
  - Better, keep `daysHumansWon` as its own counter, maintained in `recordDayResult`.

#### M4. The home page runs about 8 uncached queries in three serial phases, one of them unbounded

- **Where:** `lib/home.ts:54-85`
- **Problem:**
  - **Phase 1:** 5 queries in parallel. One is `countDistinct(submissions.player_id) where puzzle_day = today`, which reads every submission of the day.
  - **Phase 2:** `loadPlayerRecord`, 2 sequential queries over the player's whole history.
  - **Phase 3:** `loadDayResult` when finished, 2–3 more queries.
  - This runs per view, on the busiest page.
- **Scenario:** With 50k players a day, each home view counts up to 250k index entries to show "players today", which is only shown once it reaches 5.
- **From reading.**
- **Fix (S/M):**
  - Add a `day:<D>:players` counter, incremented in submit on a player's first answer of the day.
  - Run `loadPlayerRecord` inside the first `Promise.all`; `vsBoss` can be picked afterwards.
  - Reuse the loaded submissions for the "finished" check.

#### M5. `daily_player_results` has no `puzzle_day` index, and roster and rules aggregate all history on every request

- **Where:**
  - `db/schema.ts:334-356`: primary key `(player_id, puzzle_day)` only;
  - `lib/roster.ts:25-61`: `loadAllTimeBosses` joins on `puzzle_day`;
  - `lib/roster.ts:91-112`: `loadWeeklyRank` filters on a `puzzle_day` range and returns one row per player this week;
  - `lib/rules.ts:159-196`: `loadBossHistory` joins every published day's rounds to every boss run.
- **Problem:** Every `/roster` and `/rules` view scans and aggregates tables that grow with players × days.
- **From reading.**
- **Fix:**
  - **(S)** Add `index("daily_player_results_puzzle_day_idx").on(t.puzzleDay)`.
  - **(M)** Compute "better than X%" in SQL with two counts, instead of shipping every row to Node.
  - **(M)** Feed `loadAllTimeBosses` from the existing `day:<D>:days:*` counters joined to `daily_sets`.

#### M6. The share landing page loads the same result two or three times per view

- **Where:**
  - `app/s/[id]/page.tsx:33` and `:60`: `loadSharedResult` runs in both `generateMetadata` and `SharedContent`, with no `cache()`;
  - `app/api/og/route.tsx:53`;
  - `lib/share-page.ts:37-39`: `loadDayResult` looks up `shares` again, then runs a full `loadGlobalTally`.
- **Problem:** That is about 6 queries × 2 per page view, plus `getPublicDailySet` (2), plus about 6 for each OG unfurl. This page is the viral entry point.
- **From reading.**
- **Fix (S):**
  - Wrap `loadSharedResult` in React `cache()`.
  - Reuse the share row instead of looking it up a second time.
  - Use M3's exact-key day tally.

### Low

#### L1. `DuelStrip` and `RoundProgress` freeze their initial props

- **Where:** `components/game/duel-strip.tsx:28` and `components/game/round-progress.tsx:25`
- **Problem:** `useState(initialPoints)` and `useState(outcomes)` ignore new props after `router.refresh()`. The header sits outside the `key={round}` div, and Activity (H2) keeps it across navigations too.
- **Scenario:** The player answers round 2 in another tab. Here, lock-in gets `already_answered` and calls `router.refresh()` without a reveal event. The scorecard then shows round 2 unplayed, and the points are 1 too low until a reload.
- **From reading.**
- **Fix (S):** Key the header by the server's answered count, or derive the shown value as server value plus reveal delta.

#### L2. A server error on submit is reported as "offline"

- **Where:** `components/game/daily-round.tsx:56` and `:90-95`
- **Problem:**
  - `response.json()` throws on a non-JSON 5xx page, and the catch says "You seem to be offline. Your answer wasn't sent."
  - The answer may already be committed.
  - The retry then gets `already_answered` and silently skips the reveal.
- **From reading.**
- **Fix (S):**
  - Check `response.ok` and the content type before parsing.
  - Show "Something went wrong" for a 5xx.
  - On `already_answered` after a retry, show that round's stored result.

#### L3. `/results` on a scheduled but unpublished day says "You haven't played today"

- **Where:** `lib/results.ts:78-95` (no `published_at` filter), used by `lib/my-day.ts:36`
- **Problem:** `loadDayResult` returns the set even when it is unpublished. `/results` then offers Play, and `/play` says "No boss today yet". No answers leak, because nobody can submit to that day.
- **Verified:** A PGlite script set `published_at = null` on a seeded day, and `loadDayResult` still returned the boss.
- **Fix (S):** Filter on `published_at <= now` for the current-day path.

#### L4. `notFound()` inside Suspense gives a soft 404

- **Where:** `app/s/[id]/page.tsx:61`. `generateMetadata` (`:29-34`) returns a title instead of calling `notFound()`.
- **Problem:** Per `not-found.md`, `notFound()` after streaming starts keeps HTTP 200 (with `noindex`). Unknown share IDs return 200.
- **From reading** (docs).
- **Fix (S):**
  - Call `notFound()` in `generateMetadata` when the share is missing.
  - Per `generate-metadata.md` ("Streaming metadata"), HTML-limited bots such as `facebookexternalhit` wait for `generateMetadata` before the response starts, so link unfurlers would get a real 404. Browsers and JavaScript-running bots would still stream.
  - Not tested.

#### L5. `/play` redirects to `/results` mid-stream

- **Where:** `app/play/page.tsx:64`
- **Problem:** `redirect()` inside the Suspense child becomes a client-side redirect after the skeleton paints (`streaming.md`), so a finished player sees a flash of the round skeleton.
- **From reading.**
- **Fix (S):** Acceptable as is. Optionally decide "finished" before the boundary.

#### L6. The results page polls `/api/stats` twice, including from a hidden tab

- **Where:** `app/results/page.tsx:179` and `:249`; `components/game/live-tug-of-war.tsx:46`
- **Problem:**
  - The page mounts two `LiveTugOfWar` components (the phone and desktop copies, one hidden by CSS), each with its own 20 s interval.
  - The interval starts even when the tab is hidden at mount.
- **From reading.**
- **Fix (S):** Share one poll through a hook or store, and start it only when the tab is visible.

#### L7. "Next round" can get stuck on its loading label

- **Where:** `components/game/daily-round.tsx:122-127`
- **Problem:** `setLeaving(true)` is never reset. If `router.refresh()` fails (offline, or an error boundary), the button stays on "Loading round 3…" with `aria-disabled`.
- **From reading.**
- **Fix (S):** Wrap the refresh in `useTransition`, and clear the label when the transition ends or fails.

#### L8. `Aggregate.pass_rate` uses all runs, not graded runs

- **Where:** `pipeline/src/pipeline/aggregation.py:28`. `tests/test_manual_import.py:65` asserts 1/6 for a fixture with ungraded runs.
- **Problem:** This contradicts DECISIONS. Nothing uses it yet, so the risk is latent until the weekly pipeline or a report does.
- **From reading.**
- **Fix (S):** Divide by `runs - unparseable - refused`, return `None` at 0, and update the test.

#### L9. `daily:schedule --replace-seed` fails once anyone has finished the seed day

- **Where:** `db/schedule.ts:140-146`
- **Problem:**
  - `clearSeedDay` deletes results and submissions but not `shares`, which has an FK to `daily_sets` with no cascade.
  - It also leaves the `day:<D>:*` counters stale.
- **Verified:** A PGlite script seeded the day, finished it as one player (which creates a share), then called `scheduleDay({ replaceSeed: true })`. Result: `violates foreign key constraint "shares_puzzle_day_daily_sets_puzzle_day_fk"`. This is development only.
- **Fix (S):** Delete the day's `shares` and `day:<D>:%` counters too, and add the case to `db/schedule.test.ts`.

#### L10. Fragile end-to-end tests

- **Where:** `e2e/pilot.spec.ts:7`; `e2e/smoke.spec.ts:209-219` and `:178`; `playwright.config.ts`
- **Problems:**
  - `waitForTimeout(300)` then `count()` for the Ready button: if the round renders late, Ready is never pressed and the test fails.
  - The shell test's `waitForTimeout(500)` and `count()` loop has the same race.
  - The live-score test takes `day` from the runner's clock, so it flakes near 00:00 UTC.
  - The desktop and phone projects run in parallel against one database, so global tallies move under each other.
- **Fix (S):**
  - Wait with `expect(ready.or(radio)).toBeVisible()` and branch on which one shows.
  - Read the day from `/api/stats`.

#### L11. `pnpm check` doesn't build

- **Where:** the `check` script in `package.json`; the merge checklist in CLAUDE.md
- **Problem:** Cache Components violations (uncached data outside Suspense) show up only in `next build`. That runs only in CI's e2e job, so a clean local check can still turn CI red.
- **Fix (S):** Add `pnpm build` to the checklist, or add a `check:full` script. The build needs no database, because `lib/db.ts` connects lazily.

#### L12. Security pointer: a cookie on a publicly cacheable response

- **Where:** `proxy.ts:26-29` (the matcher covers `/api/stats`) and `app/api/stats/route.ts:14` (`public, s-maxage=15`)
- **Problem:** A request without a cookie gets `Set-Cookie: wc_pid=…` on a response that shared caches may store.
- **See the security review.**

#### L13. Security pointer: `og:image` built from request headers

- **Where:** `app/s/[id]/page.tsx:20-27`
- **Problem:** `og:image` is built from the `x-forwarded-host` or `host` header.
- **Fix:** Prefer a configured site URL (`metadataBase`). **See the security review.**

#### L14. Security pointer: `/api/og?day=` renders a fresh image for any date

- **Where:** `app/api/og/route.tsx:133-155`
- **Problem:** Each request renders a new image with no caching, for any date, and nothing in the app links to it.
- **Fix:** Remove it, or cache it. **See the security review.**

### Nit

- **N1. Duplicate per-boss tally.** `recordByBoss` (`lib/scoring/index.ts:88-99`) is dead code, used only by its test. `loadPlayerRecord` (`lib/results.ts:240-252`) re-implements it. Keep one.
- **N2. Unreachable par paths.** Migration 0007 forbids publishing a day without a par, so two paths can't run for new days:
  - `recordDayResult`'s `par === null` branch on the submit path;
  - the `daily:set-par` backfill. Its test (`db/schedule.test.ts:331`) reaches it only by inserting submissions directly into an unpublished day.

  Keep them as defence, but say so in comments.
- **N3. Hard-coded round counts.** Replace them with `ROUNDS_PER_DAY`:
  - "of 5 rounds answered" in `app/results/page.tsx:41`;
  - "5 puzzles" in `app/s/[id]/page.tsx:80`.
- **N4. Three implementations of option labels.** Each renders "number · label, or the grid":
  - `app/play/page.tsx:67-81`;
  - `components/game/round-reveal.tsx:57-70` (`badge`);
  - `app/results/page.tsx:64-78` (`label`).

  Use one helper.
- **N5. Non-null assertions on database dates.** `formatDay(parsePuzzleDay(x)!)` appears in `app/page.tsx:58` and `app/roster/page.tsx:147` and `:167`. Map the schema's `date` column to `PuzzleDay` instead.
- **N6. Unformatted roster date.** `lastMet` shows as raw `YYYY-MM-DD` (`app/roster/page.tsx:74` and `:119`); other pages use `formatDay`.
- **N7. Doc drift.**
  - CLAUDE.md lists Motion, but it isn't a dependency; the shell game uses the Web Animations API.
  - The "Open questions" in DECISIONS still list the round-5 weight and the rate-limit backend, both now decided.
- **N8. Hard-coded keys in the dry run.** `pipeline/src/pipeline/manual_import.py:182-185` uses `("A", "B", "C")` instead of the manifest's option keys.
- **N9. Metrics that need a one-line comment:**
  - `daysPlayed` and `streak` count unfinished days.
  - "players today" counts anyone with one answer.
  - `daysHumansWon` includes today while it is in progress.

---

## 3. Test gaps (in priority order)

1. **Parser edge cases** (`pipeline/tests`), guarding H1: "final answer is a …", "A or B", a lower-case key, "I'd say B", and two letters in the final clause.
2. **Shell game hidden and shown again** (H2). This needs a DOM test environment: Vitest currently runs in `node`, so add `happy-dom` and `@testing-library/react` as dev-only dependencies. Hide the component (or unmount it) mid-animation, show it again, and check that Ready is back and the answers unlock after a replay. Also add an e2e check: Quit mid-shuffle, then Continue.
3. **Concurrent submits on real Postgres** (H3), as a small suite against CI's Postgres service, since PGlite has a single connection:
   - two parallel last-round submits from one player record one result and move the day counters once;
   - two players finishing at once don't deadlock.
4. **Importer freeze** (M2): a run for the boss, on a puzzle whose day has a par, is refused.
5. **Reveal and share consistency** (M1): a fixture with refusals, checked through both `duelLine` and `botSolved`.
6. **Component tests for the play loop:**
   - `ChoiceForm`: the alerts, the rate-limit countdown, the `day_closed` link, and number keys and Enter ignored while sending;
   - `DuelStrip` and `RoundProgress`: they update on a reveal.
7. **Roster:**
   - the weekly day strip on a Sunday and across a month boundary;
   - `loadAllTimeBosses` excludes unpublished days and days published in the future.
8. **Share landing:**
   - same-day versus other-day copy;
   - an unknown ID returns 404 (after L4);
   - `/api/og?share=` for a missing share returns 404 without cache headers.
9. **`--replace-seed`** after a finished seed day (L9).
10. **Accessible names** of the boss marks and the weekly strip: check the text, not the colour.

---

## 4. Refactors worth doing (separate from the bugs)

- **One round-state channel instead of window events.** `ChoiceForm`, `ShellGame`, `DuelStrip` and `RoundProgress` coordinate through untyped `window` events with no round identity. A small context or store scoped to one `/play` render would make the flow explicit and typed. It would also be the natural place to reset on hide, which removes H2 and L1 by construction.
- **A day-stats module.** Explicit `incrementAnswer`, `incrementDayOutcome`, `incrementPlayersToday`, `readDayTally(day)` and `readAllTime()` would replace hand-built counter keys and `LIKE` scans. H3, M3 and M4 would then be fixed in one place.
- **One "boss result" type.** `{ runs, correct, graded, modalWrongAnswer }` plus `botSolved()`, in a client-safe module used by submit, results, share and OG.
- **Request-scoped `cache()` on the loaders** (`loadDayResult`, `loadSharedResult`, `loadPlayerRecord`), so pages can call them freely.
- **The shell game as a cancellable timeline.** One function driven by an `AbortSignal`; the component only renders the phases.
- **An option-display helper** (N4).

---

## 5. Checked and fine (no need to re-review)

- **Scoring:**
  - `roundPoints`, `maxScore` (6) and `playerScore` are correct.
  - `botPar` is half-down, with an epsilon guard for 2.5000000000000004, and is marked incomplete for a round with no graded runs.
  - `beatBoss` uses strict `>`, so a tie goes to the boss.
  - `streak` works across UTC months.
- **UTC handling:**
  - `lib/time` uses UTC getters only.
  - `parsePuzzleDay` rejects impossible dates and handles years 0–99.
  - `weekStart` maps Sunday to the previous Monday.
  - The countdown counts down the server's `msUntilReset` with `performance.now()`: no client clock and no hydration mismatch.
  - Submit checks `day === puzzleDay(now)` on the server.
- **The submit transaction:**
  - The advisory lock works under the transaction pooler.
  - The primary key is the one-answer guard.
  - The day result is idempotent, and the day counters move only when a result is newly recorded.
  - There's no deadlock risk: every transaction takes the counter rows in the same order (answers, then the day's outcome, then days).
  - The answer and bot data are read only after the insert.
- **`daily:set-par`:** it can't race live submits. The `published_needs_par` check means nobody can submit to a day without a par. The par-once trigger and the immutability of `model_runs` hold.
- **Pipeline import idempotency:**
  - Runs are keyed by puzzle, model, batch and run index (`existing_response`). A re-run skips them.
  - A file edited after import is reported, never applied.
  - The whole import is one transaction, and `model_results` is recomputed from all stored runs, not added to.
- **The `MIN_PUBLIC_COUNT` (5) gates** are all present: the home headline and "players today", the tug-of-war, the roster win rate, the "better than X%" rank (`MIN_RANKED_PLAYERS`) and the share-card status.
- **Rule 1 on the client:**
  - `toPublicDailySet` picks fields explicitly and validates them with a strict schema.
  - The reveal, the scorecard and the shell lift come only from the submit response.
  - `/api/runs` requires a submission for that puzzle and returns 403 alike for unknown and unanswered puzzles.
- **Hydration:**
  - `ShareActions` uses `useSyncExternalStore` with server snapshots.
  - `CountUp` server-renders its final value.
  - The theme script and `suppressHydrationWarning` are set on `<html>`.
- **Listener cleanup:** every `window` and `document` listener and interval in `components/game/*` is removed in its effect cleanup. H2 is about the async loop and preserved state, not about listeners.
- **Stale round state across rounds:** `/play`'s round content is keyed by `round.round`, so the form, the shell game and the reveal remount on each round. Only the header carries state (L1).
- **Cache Components:**
  - Every page reads the clock, cookies or the database inside `<Suspense>`, after `connection()`.
  - Route handlers send `no-store`, except `/api/stats` (a 15 s shared cache) and the share OG image (`immutable`). `immutable` is safe only once M2's guard exists.
- **Server/client boundaries:**
  - Server modules import `server-only`, enforced by `lib/boundaries.test.ts`.
  - Client components import only the pure `lib/scoring`, `lib/game` and `lib/share`.
- **Accessibility (rule 7), in the components reviewed:**
  - The scorecard, the answer marks, the share squares and the tug-of-war pair colour with a shape or text.
  - Options are at least 50 px tall, and icon links are 44 px.
  - Keys 1–3 and Enter work, and are ignored inside other inputs.
  - Focus moves to the round heading, then to the reveal button.
  - There are no ticking live regions.
- **Tooling:**
  - `pnpm check` is clean (321 + 48 tests).
  - `cn` is shadcn's own package.
  - CI uses a frozen lockfile and `uv sync --locked`, and runs e2e as the least-privilege role against a throwaway Postgres.
