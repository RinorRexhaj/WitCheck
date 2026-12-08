# WitCheck security and abuse review

Date: 2026-12-08 · Commit reviewed: `660d583` (main) · Scope: Next.js app, migrations 0000–0009, scripts, Python pipeline.
Method: code reading plus dynamic proofs on a throwaway local database (PGlite on `127.0.0.1:55432`, `pnpm build && next start --port 3100`, `DATABASE_ENV=test`). No traffic went to Supabase, Vercel or any other external host. This is a review only: no code was changed.

## 1. Summary

**Overall posture.** The data-protection basics are solid. Answers never reach the browser before submit. The database role is least-privilege with RLS, Supabase API roles get no grants, model runs and pars are immutable, SQL is parameterised and every route validates input with strict Zod schemas. The weak area is **abuse resistance**. A player is whatever UUID the client sends, the proxy mints a fresh one for any cookieless request, and the only other limit is per IP. So the public numbers the product is built around (Humans vs AI, today's tug-of-war, Slayers ranks) can be moved by a short script. That holds **with the intended production configuration** (`TRUSTED_PROXY=vercel`), and it is unlimited with the default configuration or over IPv6. Rule 6 is not met in practice.

**Top 5 issues**

1. **H1: Identities are free, so the per-player limit does nothing.** One IPv4 can finish about **8,640 winning games a day** with correct configuration, and one IPv6 /64 has no cap at all. Proved.
2. **H2: The per-IP limit fails open.** `TRUSTED_PROXY` defaults to `none`, and then a single script finished **200 winning games in 15 s**. Proved.
3. **M1: `/api/submit` accepts cross-site "simple" requests** (`text/plain`, foreign Origin), and the proxy gives each one a new identity. Any web page can turn its visitors into distributed voters with real, varied IPs. Proved.
4. **M2: A second cookie reveals every answer.** Play once in a throwaway browser, then replay the answers. This cheats the streak, the record and Slayers, and feeds H1. Proved.
5. **M5 and M6: Script guards trust a self-declared label, and no clean path into production exists.** Content can only reach production by labelling production `development`, which also unlocks the seed and fake runs. Separately, nothing in code stops new bot runs from changing pass rates behind a frozen par. Reasoned from code.

**Counts:** Critical 0 · High 2 · Medium 8 · Low 7 · Info 7.

---

## 2. Findings

### High

#### H1. Identities are free, so per-player limits don't constrain scripts; rule 6 is not met even when correctly configured

- **Where**
  - `lib/player.ts:11-16`: `isPlayerId` accepts any client-chosen UUIDv4, and nothing proves the server issued it.
  - `proxy.ts:10-29` with its matcher at `proxy.ts:27-29`: the proxy mints a new ID for every cookieless request, `/api/submit` included, so `missing_player` (`lib/api/submit.ts:66`) is effectively unreachable.
  - `lib/api/submit.ts:69-81`: the limits are 10/min per player and 30/min per IP. The IP key is the full address, so IPv6 is not bucketed (`lib/request-ip.ts:10-17`).
- **What's wrong**
  - A script uses a new UUID for every game.
  - The only real limit is 30 submits per minute per IP. A game is 5 submits, so that is 6 finished games per minute per IPv4: about 8,640 a day, each adding to `days:beat` (or `days:lost`).
  - Over IPv6, every address in the attacker's /64 (2^64 of them) is a separate bucket.
  - The Humans vs AI headline, today's tug-of-war, "bosses beaten by humanity", the per-boss win rate on `/roster` and every honest player's "better than X%" are all derived from these rows.
  - `MIN_PUBLIC_COUNT` (5) is passed in the first minute.
- **Proved** (`TRUSTED_PROXY=vercel`, scripts kept outside the repo)
  - A) One IPv4 through `x-forwarded-for: 203.0.113.7`, 20 games, correct answers: **6 finished, 14 got 429**, which is the expected 6 games/min.
  - B) A new address in `2001:db8:1:2::/64` for each game, 100 games: **100 finished, 0 got 429**.
  - The answers came from one throwaway cookie (M2).
  - Repro: start the scratch PGlite server, then `DATABASE_URL=… DATABASE_ENV=test pnpm db:migrate && pnpm db:seed && pnpm build`, then `TRUSTED_PROXY=vercel next start --port 3100`. Loop: `POST /api/submit` with `cookie: wc_pid=<new uuid>` and a fixed or rotating `x-forwarded-for`. Read `GET /api/stats` before and after.
- **Fix** (M, layered; the owner should choose, see §5)
  1. Bucket IPv6 by /64 (or /56) in `clientIp`/`hashIp`. Size S.
  2. Make identity cost something. Issue an HMAC-signed cookie (`id.issuedAt.sig`) in the proxy and reject unsigned or forged IDs in submit (S–M). Then either:
     - only count a finished game toward public tallies when the cookie is older than N minutes and its rounds weren't answered faster than a human could, or
     - require a small proof-of-work or Turnstile token for the first submit of a new ID.
  3. Add a per-IP **daily** cap on games counted toward public tallies (for example 20 per IP or /64 per day). Above the cap the player still plays and still gets a personal result, but isn't counted. This avoids locking out players behind carrier-grade NAT (many users sharing one IPv4).
  4. Turn on Vercel Firewall rate-limit rules for `/api/submit` as an outer layer.
  5. Keep an audit trail (`players.created_at` plus submission times) so that once counters are derived from rows, the owner can recompute them without suspected bot rows.

#### H2. The per-IP limit fails open: by default only the (free) per-player limit applies

- **Where:** `lib/env.ts:15` (`TRUSTED_PROXY` defaults to `"none"`) and `lib/request-ip.ts:14`.
- **What's wrong**
  - With `none`, `ipHash` is null and only the per-player key is checked, so H1 becomes unlimited.
  - Nothing stops a production deploy without `TRUSTED_PROXY`. A forgotten environment variable, or a non-Vercel host (which ARCHITECTURE.md says must work), silently removes the only effective limit. `/api/pilot/answer` and `startPilot` behave the same way.
- **Proved:** with `TRUSTED_PROXY=none`, one cookie harvested the answers and then **200 games finished in 15.5 s with 0 rate-limited**. `days:beat` went from 1 to 201.
- **Fix** (S)
  - In production (`NODE_ENV=production`), refuse to start unless `TRUSTED_PROXY` is set explicitly.
  - Add values for other hosts: for example `x-real-ip`, or a trusted-hop count for `x-forwarded-for` (use the right-most untrusted entry, not the first).
  - Log once at start-up which header IP limits are based on.

### Medium

#### M1. `/api/submit` and `/api/pilot/answer` accept cross-site simple requests; the proxy gives each a fresh identity

- **Where**
  - `app/api/submit/route.ts:11-16` and `app/api/pilot/answer/route.ts:20-25`: `request.json()` ignores `Content-Type`.
  - `proxy.ts:27-29`: the matcher covers `/api/*`.
- **What's wrong**
  - A `fetch(..., {method:"POST", mode:"no-cors", body: JSON})` from any origin is sent as `text/plain`, a CORS "simple" request with no preflight. The server parses it and grades it.
  - This is **not** CSRF against a victim's account. `SameSite=Lax` keeps the victim's cookie off cross-site POSTs, so each request gets a new identity.
  - The real problem is **distributed voting**. Any page, ad or forum embed can make every visitor's browser submit answers from a real residential IP, which defeats the per-IP limit in H1.
  - Without a cookie that persists between requests, each request is a single round. So this mainly moves the raw `answers:*` tallies. It also creates a player row per request.
- **Proved:** `POST /api/submit` with `content-type: text/plain;charset=UTF-8`, `origin: https://evil.example`, `sec-fetch-site: cross-site` and no cookie returned **200** with the grade, `correctAnswer`, bot data and a new `Set-Cookie: wc_pid=…`.
- **Fix** (S)
  - Reject anything other than `application/json` with 415. That forces a preflight, which fails because there are no CORS headers.
  - Reject `Sec-Fetch-Site: cross-site` (and an `Origin` that doesn't match the site).
  - Take `/api/*` out of the proxy matcher, so the API never mints identities. The page visit already sets the cookie, and submit should return `missing_player` without one.

#### M2. A second cookie reveals every answer, so per-player secrecy is per-browser

- **Where:** `lib/api/submit.ts:151-161` returns `correctAnswer`; this combines with H1's free identities.
- **What's wrong**
  - Rule 1 holds per identity, but identities are free. Answer all five rounds in a private window (or with `curl`), then play for real with the main cookie and a perfect score.
  - That inflates the player's own streak, record and Slayers rank, and it supplied the answers for every proof above.
  - Inherent to an anonymous daily game, but it's worth deciding how far to go.
- **Proved:** one throwaway UUID submitted `A` for rounds 1–5 and got `{1:B, 2:A, 3:C, 4:B, 5:A}` back.
- **Fix** (owner decision, §5)
  - Any of H1's identity-cost measures also raises the cost here.
  - Optionally, don't count a player's game toward Slayers or tallies when the same IP (or /64) already finished today under another ID.
  - At minimum, document it as an accepted limit in DECISIONS.

#### M3. Rate-limit write amplification, unbounded `rate_limits` growth and a costly prune

- **Where**
  - `lib/api/submit.ts:69-81`: the player key is consumed before the IP key.
  - `lib/rate-limit/postgres.ts:49` (prune on 1% of calls) and `lib/rate-limit/postgres.ts:58-64` (`DELETE … RETURNING key`).
- **What's wrong**
  - Every request with a new cookie inserts a new `submit:player:<uuid>` row **before** the IP check runs, so a blocked IP still writes one row per request, as fast as it can send.
  - Rows are only removed by a prune that runs on about 1% of calls. When it runs, it deletes every expired row in one statement inside a user's request and returns every deleted key into Node memory.
  - Under attack, that is a large delete plus a large array allocation on a random player's request. At low traffic, pruning almost never runs (see L2).
- **Proved:** from an IPv4 that was already blocked, 100 requests with fresh cookies all got **429**, yet the `player` key rows went from 422 to 643. That is +221 for the whole run, including 100 from the blocked requests.
- **Fix** (S)
  - Check the IP key first, and skip the per-player check (and its row) for a player ID the database has never seen.
  - Prune on a schedule (`pg_cron` every 5 min, or the daily job) in batches (`delete … where ctid in (select … limit 5000)`), with no `RETURNING`.

#### M4. Fake identities make every other page more expensive; no limits on GET routes and no statement timeout

- **Where**
  - `lib/roster.ts:97-112`: `loadWeeklyRank` loads one row per player for the whole week into Node on every `/roster` render.
  - `lib/roster.ts:30-56`: an all-time join over `daily_player_results`.
  - `lib/home.ts:54-73`: about 6 queries per home view, including `count(distinct player_id)` over today's submissions.
  - `/s/[id]` calls `loadSharedResult` twice (metadata and body).
  - `lib/db.ts:42-47`: a pool of 3, and the app role has no `statement_timeout`.
- **What's wrong**
  - Each scripted game adds about 8 rows: player, 5 submissions, result and share. At H1's rates that is tens of thousands of rows a day per IPv4, and unbounded over IPv6.
  - `/roster` cost grows with the number of (fake) weekly players.
  - Supabase disk-full turns the database read-only, which takes the game down.
  - None of the GET pages or APIs are rate-limited, and only `/api/stats` is cached.
- **Proved in part:** row growth was measured above. The page costs are reasoned from the code.
- **Fix** (M)
  - Compute the weekly rank in SQL (`percent_rank()` / `count(*) filter`) and return one row.
  - Cache the global tally and roster aggregates with `'use cache'` plus `cacheLife` for 15–60 s.
  - Run `ALTER ROLE witcheck_app SET statement_timeout = '5s'` (and `idle_in_transaction_session_timeout`).
  - Add Vercel Firewall rate rules for page and API GETs.
  - Set a Supabase disk alert.

#### M5. Script guards trust a self-declared label, and there is no safe path into production

- **Where**
  - `db/seed-data.ts:161-171` (`assertSeedAllowed`), `scripts/daily-schedule.ts:40-41`, `scripts/puzzles-import.ts:17-22`.
  - `pipeline/src/pipeline/manual_import.py:126-146`.
  - `docs/LAUNCH.md` §4.
- **What's wrong**
  - Every guard checks `DATABASE_ENV`, which sits in the same `.env.local` as `DATABASE_URL_DIRECT`. Point the URL at production and leave `DATABASE_ENV=development`, and the following all write to production:
    - the seed, which inserts a published fake day for today if none exists;
    - `--fake-runs` and `--replace-seed`;
    - `--approve-all`.
  - Worse, `puzzles:import` and `pilot:import` **only** allow `development`/`test`, while LAUNCH.md §4 says to import real results into production. The only way to follow the checklist is to label production `development`, which disables every other guard.
  - The connection string is never printed (`describeDatabase` strips credentials), which is good.
- **Reasoned from code.**
- **Fix** (S–M)
  - Store the environment **in the database**: a one-row `app_meta(environment)` table, set by hand per Supabase project and never by a migration. Every script reads it from the database it is connected to.
  - Add a distinct `production` value that permits `puzzles:import`, `pilot:import`, `daily:schedule` and `daily:set-par` but never the seed, `--fake-runs`, `--replace-seed` or `--approve-all`.
  - Print the target's project ref and environment, and ask for confirmation (or `--yes`) for production writes.

#### M6. Importing new runs for a scheduled puzzle silently changes the pass rates shown against a frozen par

- **Where**
  - `pipeline/src/pipeline/manual_import.py:118-121` and `pipeline/src/pipeline/manual/store.py:171-188`: an unconditional upsert of `model_results`.
  - `app/api/og/route.tsx:127`: share images are cached `immutable` for a day.
- **What's wrong**
  - DECISIONS (2026-12-07) says not to import runs for puzzles already in a scheduled day, but only the process enforces it.
  - One import recomputes `model_results` for any puzzle, published or not. After that, the reveal pass rates, the boss squares on shares (`botSolved`) and the results page disagree with the par players were scored against.
  - Cached OG images keep showing old squares while pages show new ones.
- **Reasoned from code.**
- **Fix** (S, interim)
  - Make `import_runs` refuse (or skip with a warning) any puzzle present in `daily_set_rounds`, with a flag to override for unpublished days only.
  - Longer term (already noted in DECISIONS): snapshot the boss numbers per day when the par is set.

#### M7. The SVG asset filter is a bypassable denylist rendered with `dangerouslySetInnerHTML`; no script CSP backs it up

- **Where:** `lib/puzzles/assets.ts:28-38` and `components/game/puzzle-figure.tsx:22` (and `:94` for grids, which are generated and escaped).
- **What's wrong**
  - The regex blocks `<script`, `<foreignObject`, `\son…=`, `javascript:` and a few tags. It misses all of the following:
    - handlers after `/` (`<image href="x"/onerror=…>`);
    - entity-encoded `java&#115;cript:` in `<a href>`;
    - `<animate attributeName="href" values="…">`;
    - external `<image href="https://…">`, which leaks players' IPs to a third party;
    - `<style>`, whose rules apply to the **whole page** when the SVG is inline.
  - The SVG source is the owner's own generator via reviewed candidate files, so this is a broken defence-in-depth guarantee, not a direct exploit.
  - Still, the schema comment and DECISIONS promise "no scripts or handlers", and there is no script CSP behind it.
- **Proved:** running the real `svgAssetSchema` (via `tsx`) **accepted** the `/onerror`, entity-encoded `javascript:`, `<animate>` href, external `<image>` and `<style>@import` payloads, and rejected only `<script>`. Execution in a browser was **not** tested.
- **Fix** (S–M)
  - Best: render physics SVGs through `<img src="data:image/svg+xml;utf8,…">`, which disables scripts, events and external loads. The trade-off is that `currentColor` theming stops working, so use two pre-rendered colour variants, or a CSS `filter: invert()` in dark mode.
  - Otherwise: parse with a real XML parser and rebuild from an element and attribute allowlist, as the generators only use `svg, title, g, path, line, polyline, circle, rect, text`.
  - Either way, add the nonce-based script CSP from LAUNCH (§5).

#### M8. The pilot is live in production with weak limits: report poisoning, pool scraping and answer inference

- **Where**
  - `app/pilot/actions.ts:17-20`: the start key is the IP hash, or **the player ID** when there's no trusted proxy (rotatable), at 5/hour.
  - `app/api/pilot/answer/route.ts:30-37`: the per-session limit is meaningless because sessions are free.
  - `lib/pilot.ts:46-52` (5 random approved puzzles per type) and `lib/pilot.ts:178` (client-supplied `ms`, capped at 10 min).
- **What's wrong**
  1. Without H2's fix, sessions are unlimited. With it, they are 5/hour per IPv4 and unlimited over IPv6. Fake sessions with chosen answers and timings skew `pnpm pilot:report`, the humans-vs-models comparison that picks the round lineup. `pilot:exclude` needs the owner to spot them.
  2. Every session shows prompts and assets of approved puzzles. Those are exactly the pool `daily:schedule` draws future days from, so a scraper sees future daily puzzles in advance. Real testers do too.
  3. A finished session shows the total correct. If the approved pool per type is about 5, every session gets the same 20 puzzles. Changing one answer between otherwise identical sessions then reveals that puzzle's answer: about 40 sessions for the whole pool.
- **Reasoned from code.** The server-action ID wasn't scripted.
- **Fix** (S)
  - Gate `/pilot` and `/api/pilot/*` behind an environment flag (`PILOT_ENABLED`, off in production after M1), or a shared invite token.
  - Don't schedule puzzles that were in the pilot (or accept and document that they were seen).
  - Apply the H1 identity cost to pilot starts.

### Low

#### L1. `/api/stats` sends a publicly cacheable response that also sets a player cookie

- **Where:** `app/api/stats/route.ts:12-15` (`public, s-maxage=15`) and the proxy matcher (`proxy.ts:27-29`).
- **What's wrong**
  - A cookieless request gets `Cache-Control: public…` **and** `Set-Cookie: wc_pid=<new id>`.
  - Vercel doesn't cache responses that set cookies, which makes this mostly harmless there, though it also makes the cache useless for cookieless callers.
  - A CDN or proxy that caches despite `Set-Cookie` would hand **one player ID to many visitors**. They would then see each other's results and block each other's rounds.
- **Proved:** both headers appear on `curl -I /api/stats` with no cookie.
- **Fix** (S): take `/api/*` out of the proxy matcher (same fix as M1).

#### L2. IP-hash retention depends on traffic, which undercuts the DECISIONS premise

- **Where:** `lib/rate-limit/postgres.ts:49`.
- **What's wrong**
  - DECISIONS accepts plain SHA-256 IP hashes because they are "pruned about an hour after their window".
  - Pruning only happens on 1% of limiter calls. At launch-level traffic (tens of submits a day), IP hashes, which can be reversed by brute force for IPv4, can sit for days.
- **Reasoned from code.**
- **Fix** (S): a scheduled prune (M3). If hashes ever live longer, switch to HMAC with a server secret.

#### L3. The Host header is reflected into `og:image` and `twitter:image` on `/s/[id]`

- **Where:** `app/s/[id]/page.tsx:20-27` and `:38` (`x-forwarded-host` or `host`).
- **Proved:** `Host: evil.example` produced `og:image content="http://evil.example/api/og?share=…"`.
- **Impact:** only the requester sees it, unless an intermediary caches HTML without keying on Host (not the case on Vercel).
- **Fix** (S): a configured `SITE_URL` with `metadataBase`.

#### L4. `/api/og?day=` is uncached and accepts any date from year 0000 to 9999

- **Where:** `app/api/og/route.tsx:133-155`.
- **Proved:** responses are `cache-control: public, max-age=0, must-revalidate`, take about 15 ms of CPU each, and any valid date works, so there are about 3.6M distinct URLs.
- **Impact:** cheap per request, but unbounded and unlimited.
- **Fix** (S): limit the range to published days up to today (or drop the `day` variant if nothing uses it), and give it the same long cache as shares.

#### L5. A share link shows today's par and the boss's per-round squares to people who haven't played

- **Where:** `lib/share-page.ts:42-48` and `app/s/[id]/page.tsx:73-91`, plus the OG image.
- **What's wrong:** for a same-day share, viewers see "AI <par>" and which rounds the boss got right before they play. That conflicts with the duel-strip decision, which hides the boss total because it "would give the hidden par away".
- **Fix:** an owner decision (§5). Option: for same-day shares, hide the AI score and boss squares until the viewer has finished, or until 00:00 UTC.

#### L6. App-role hardening gaps

- **Where:** `lib/db.ts:24-31`; DB role config.
- **What's wrong**
  - Connecting as the owner in production only logs a warning.
  - `witcheck_app` has no `statement_timeout` (M4) and keeps the database `TEMP` privilege (checked on PGlite: `can_temp = true`, `can_create = false`, `bypassrls = false`).
- **Fix** (S)
  - Fail closed in production unless `ALLOW_OWNER_DB=1`.
  - `ALTER ROLE witcheck_app SET statement_timeout='5s'`.
  - `REVOKE TEMP ON DATABASE postgres FROM PUBLIC` where Supabase allows it (optional).

#### L7. `TRUSTED_PROXY=vercel` is only correct when nothing sits in front of Vercel

- **Where:** `lib/request-ip.ts:14-16`.
- **What's wrong**
  - Vercel overwrites `x-forwarded-for` with the connecting IP. With a CDN in front (for example Cloudflare), that IP is the CDN edge, so **many players share one bucket** and 30 submits/min becomes close to a global cap. That is a self-inflicted denial of service.
  - The same setting on a non-Vercel host takes the client's spoofable first entry, which lets an attacker exhaust any real IP's bucket.
- **Reasoned** from code and Vercel's request-headers docs.
- **Fix** (S): document "no proxy in front of Vercel", or add a `cloudflare` mode (`cf-connecting-ip`) through Vercel's verified-proxy setting. Use the platform's IP helper rather than parsing the header yourself.

### Info

- **I1. Answers are in the repository.** `puzzles/candidates`, `puzzles/REVIEW.md`, `pilot/results` and the seeded, deterministic generators let anyone with read access get every future answer. The repo is private (checked with `gh`). Keep it private, limit collaborators, and never open-source it while unpublished puzzles are in it.
- **I2. Cookie.** `wc_pid` is httpOnly, `Secure` in production, `SameSite=Lax`, 400 days and 122 random bits (checked). Consider the `__Host-` prefix. Add explicit `Strict-Transport-Security` for non-Vercel hosts; Vercel adds HSTS itself, but verify on the custom domain.
- **I3. Share-ID collision.** `db/day-result.ts:85-88` targets `(player_id, puzzle_day)` in `onConflictDoNothing`, so a collision on the `id` primary key (about 59 bits) would throw and fail that player's last-round submit. Negligible; retrying fixes it.
- **I4. Trigger functions keep `PUBLIC` EXECUTE.** The revokes name `anon`/`authenticated` only, but trigger functions can't be called directly, so this is harmless.
- **I5. Privacy link.** `pilot_sessions.player_id` links a tester's playtest answers and timings to their game history. There's no retention policy for `players`/`submissions` (anonymous, but kept forever). Mention both in a privacy note.
- **I6. Unpublished days.** `loadDayResult` (`lib/results.ts:83-94`) doesn't filter on `published_at`. Today's unpublished set makes `/results` say "You haven't played today" instead of "No boss today yet". Nothing leaks: no boss name is shown on that branch.
- **I7. Dependencies.** `pnpm audit --prod` found **no known vulnerabilities**. `uv pip list --outdated` in `pipeline` listed **nothing outdated**.

---

## 3. Rate-limit table

| Endpoint / action | Limit today | Cost per request | Recommendation |
|---|---|---|---|
| Identity minting (`proxy.ts`, every matched path) | **None**; any UUIDv4 is also accepted from the client | 0 DB (cookie only), but every downstream limit keys on it | Signed cookie (H1); take `/api/*` out of the matcher (M1, L1) |
| `POST /api/submit` | 10/min per player (bypassable, H1); 30/min per IP **only** with `TRUSTED_PROXY=vercel` (H2); IPv6 by full address | 1–2 limiter upserts plus a transaction of about 8 statements; writes player, submission, counters, and result and share on round 5 | IPv6 /64, IP key first (M3), fail closed (H2), daily per-IP cap on what counts, JSON-only and same-site (M1), Vercel Firewall rule |
| `POST /api/pilot/answer` | 30/min per session (sessions are free); 30/min per IP with a trusted proxy | 1–2 upserts plus about 6 statements | Gate the pilot (M8); JSON-only (M1) |
| Server action `startPilot` | 5/hour per IP hash, or **per player ID** without a trusted proxy | 1 upsert plus 4 `ORDER BY random()` scans of `puzzles` and 21 inserts | Gate the pilot (M8) |
| `GET /api/stats` | None; `s-maxage=15` (not cached for cookieless callers on Vercel, L1) | 2 queries (counters `IN` and `LIKE '%days:%'`) | Fine once L1 is fixed; add a Firewall rule |
| `GET /api/runs?puzzle=` | None; access needs a submission for that puzzle | 3 queries | Acceptable; add a Firewall rule |
| `GET /api/og?share=` | None; `immutable`, 1 day at the CDN | About 5 queries plus a render, only on a cache miss | Acceptable |
| `GET /api/og?day=` | None; **not cached**, any date (L4) | Render only (about 15 ms) | Limit the range and cache, or remove |
| `/` home | None | About 7 queries, including `count(distinct)` for today | Cache the tally and player count for 15–60 s (M4) |
| `/play` | None | 2–3 queries | Acceptable |
| `/results`, `/share` | None | About 6–8 queries | Cache the tally (M4) |
| `/roster` | None | All-time join plus **one row per weekly player** loaded into Node | Rank in SQL and cache (M4) |
| `/rules` | None | 2–3 queries, including all of today's boss runs | Cache per day |
| `/s/[id]` | None (62^10 ID space; enumeration not feasible) | `loadSharedResult` **twice** (metadata and body) plus today's set | Wrap it in `cache()`, then add a Firewall rule |
| `/pilot/[session]` | None (UUID capability) | 4 queries | Gate the pilot (M8) |

Platform layer: none of these have an outer limit. Before launch, set up Vercel Firewall (or WAF) rate rules for `/api/*` and page GETs, and a Supabase disk and connection alert.

---

## 4. Checked and found sound

- **Rule 1 payload.**
  - `getPublicDailySet` selects public columns only, then validates with a strict Zod schema, so an extra field fails instead of leaking.
  - `/play` passes only the public round to client components. RSC data for unanswered rounds holds no answer, grade, pass rate, par or raw response.
  - Results, records and the par are only computed from the player's own submissions (`lib/results.ts:97-138`). The par is only shown once the player has finished.
- **`/api/runs` gating.** It needs a submission for the round holding that puzzle. Unknown and unanswered puzzles both return 403, and only the day's boss's runs are returned.
- **`/rules`** shows only how runs were made (source, settings, counts, dates), never responses or pass rates. Raw responses render as React text, escaped (`components/game/results-row.tsx:161`).
- **Shares** use a random 10-character ID (about 59 bits from `randomBytes` with rejection sampling). The cookie never appears in a URL. The share page and OG image only carry the score, par, squares and boss name. Unknown and invalid IDs return null with the regex checked before any query.
- **Submit integrity.**
  - The day comes from the server's UTC clock.
  - `published_at <= now` is checked inside the transaction.
  - The choice must be one of the puzzle's options.
  - The `(player, day, round)` primary key means one answer per round.
  - A per-player advisory lock (works under the transaction pooler) makes exactly one transaction record the day.
  - Counters move only after a successful insert, in the same transaction, and day counters only when a result is newly inserted. There is no double counting under concurrency.
  - The limiter upsert is atomic: concurrent requests can't both take the last slot.
- **Database.**
  - RLS is on for every table, with explicit per-command policies for `witcheck_app`.
  - The app role cannot write to `puzzles`, `model_runs`, `model_results` or `daily_sets`, has no `CREATE` on `public` and doesn't bypass RLS.
  - `anon`/`authenticated` lose all table grants, and default privileges are revoked.
  - `model_runs` blocks UPDATE, DELETE and TRUNCATE. `bot_par` is set once, and publishing needs a par (check constraint).
  - FKs tie submissions to `daily_set_rounds`.
  - All SQL is parameterised. The only `sql.raw` is a constant, and `sql` templates take bound values. The Python store uses `%s` parameters.
- **Server action CSRF.** Next.js 16 compares Origin with Host/`X-Forwarded-Host` for server actions (`node_modules/next/dist/docs/app/guides/data-security.md`, "Allowed origins"), and no `allowedOrigins` is configured.
- **Input validation.**
  - Every route parses with strict Zod schemas: submit `day`/`round`/`choice`, runs `puzzle: uuid`, og `day` or a 10-character `share`, pilot `session`/`puzzle` UUIDs and the choice.
  - Pilot `ms` is clamped.
  - Grid and shell assets are tight numeric schemas. Grid SVGs are generated and escaped (`escapeXml`).
- **Headers.** `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy` and `Permissions-Policy` were all present (checked with curl), and `X-Powered-By` is off. There is no open redirect: every redirect target is a constant or a server-made UUID path.
- **Secrets.** `serverEnv` errors name the variable, not its value. Scripts print `host:port/db` only. The web app has no model keys (rule 4).
- **Theme script.** It's a constant, with no user input.

---

## 5. Owner decisions needed

1. **How much should a public tally cost to fake?** (H1, M2). Options, from lightest:
   - a) IPv6 /64 buckets plus a daily per-IP cap on *counted* games, with play itself unlimited;
   - b) a signed cookie plus a minimum cookie age or human-speed check before a game counts;
   - c) proof-of-work or Turnstile on a new identity's first submit.
   - (a) plus (b) is recommended. Any cap affects players behind carrier-grade NAT (many users sharing one IPv4), which is why counted games, not play, should be limited.
2. **Fail closed on `TRUSTED_PROXY`** (H2). Production would then refuse to start without it. This changes the "any Node host must work" stance into "must be configured".
3. **Same-day share contents** (L5). Should a shared link show today's par and boss squares before the viewer plays? This conflicts with the hidden-par reasoning in the 2026-12-08 duel-strip decision.
4. **Second-cookie answer replay** (M2). Accept it and document it, or exclude games from tallies and Slayers when the same IP already finished today?
5. **The pilot after M1** (M8). Turn it off in production, or put it behind an invite token? Also decide whether pilot-seen puzzles may be scheduled.
6. **The environment marker and production imports** (M5). Add an `app_meta` row per project, and a `production` mode that allows imports but never fake data. This changes the "the seed refuses unless `DATABASE_ENV` is development or test" decision.
7. **IP-hash retention** (L2). Keep plain SHA-256 only if a scheduled prune makes "about an hour" true. Otherwise move to HMAC.
8. **Enforce "no imports into scheduled puzzles" in the importer** (M6) before the snapshot fix is chosen.
9. **Script CSP and the SVG rendering path** (M7). `<img>` rendering is safer but loses `currentColor` theming.

---

### Appendix: local repro notes

- **Database:** `node server.mjs` in the scratch `pgserver` folder (PGlite, `127.0.0.1:55432`).
- **Environment:** `DATABASE_URL=DATABASE_URL_DIRECT=postgres://postgres:postgres@127.0.0.1:55432/postgres`, `DATABASE_ENV=test`, `DATABASE_POOL_MAX=1`.
- **App:** `pnpm db:migrate && pnpm db:seed && pnpm build`, then `TRUSTED_PROXY=none|vercel next start --port 3100`.
- **Scripts** (kept outside the repo, in the reviewer's scratchpad):
  - `swing.mjs`: harvest the answers, then N games with fresh cookies.
  - `vercel-mode.mjs`: runs A–D above.
  - `svg-bypass.ts`: run with `node node_modules/tsx/dist/cli.mjs <file>`.
- **Results:**
  - `none`: 200 of 200 games, `days:beat` from 1 to 201.
  - `vercel`: A 6 of 20 finished; B 100 of 100; C 100×429 with +221 player-key rows; D 200 cross-site.
- All local servers were stopped afterwards. The app ran as the owner role on PGlite. App-role privileges were checked with `has_*_privilege` queries.
