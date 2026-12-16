# Launch checklist

Manual steps that code can't do. Work through them for each environment
(Supabase dev first, then production). Never paste passwords or connection
strings into chat, issues or commits.

## 1. Production database

- [ ] A **separate** Supabase project for production (never reuse dev).
- [ ] Apply migrations with `pnpm db:migrate`, with `DATABASE_URL_DIRECT`
      pointing at the production project's session pooler (owner role).
- [ ] Mark each database by hand in its SQL editor, once (scripts never set
      it). Production: `insert into app_meta values ('environment', 'production');`
      Dev: the same with `'development'`. Scripts read this marker from the
      database they're connected to:
  - no marker: every script write is refused;
  - development: everything runs;
  - production: `puzzles:import`, `pilot:import`, `pilot:exclude`,
    `daily:schedule`, `daily:set-par` and `testers` run only with `--yes`, after
    printing the target and its Supabase project ref; the seed,
    `--fake-runs`, `--replace-seed` and `--approve-all` never run.

- [ ] Migration 0015 (puzzles return after unplayed days) must be applied
      **before** the code that uses it is deployed: without it `/days` fails.
      The older code keeps working with the migration in place.
- [ ] After your first play on the live site, mark your own browsers as
      testers, so checking the site doesn't use up a day's puzzles. Play a
      round, then before 00:00 UTC run `pnpm testers list`, find yourself by
      time, and run `pnpm testers add <player-id> --yes`. Repeat for each
      browser; the mark lasts while its WitCheck cookie does.

## 2. Database role for the app

The app connects as `witcheck_app`, a least-privilege role created by
migration 0006 without a login (`db/app-role.test.ts` lists what it may do).

1. In the Supabase dashboard → SQL editor, give the role a login with a strong,
   new password (generate one in your password manager):

   ```sql
   alter role witcheck_app with login password '<new password>';
   ```

2. Set `DATABASE_URL` to the **transaction pooler** (port 6543) as
   `witcheck_app.<project-ref>` with that password: in `.env.local` for dev, in
   the host's environment variables for production. Keep
   `DATABASE_URL_DIRECT` on the owner role for scripts; it never goes to the
   host.
3. Restart the app and play a round. In production the app refuses to
   connect if `DATABASE_URL` uses another user (set `ALLOW_OWNER_DB=1` only
   for a local production build against a scratch database).

To rotate the password, run the `alter role` again and update `DATABASE_URL`.

## 3. Host (Vercel or any Node host)

- [ ] Environment variables (production refuses to start without the first
      three):
  - `DATABASE_URL` as `witcheck_app`.
  - `TRUSTED_PROXY`: `vercel` on Vercel. For other hosts, `x-real-ip` or
    `hops:N` (N proxies append to `x-forwarded-for`). `none` switches per-IP
    limits and counting off, so use it only for a direct, local server.
    `vercel` assumes nothing sits in front of Vercel: behind another CDN
    (Cloudflare, for example) every player shares the CDN's IP and its
    per-IP limit. Don't put a proxy in front without revisiting this.
  - `PLAYER_COOKIE_SECRET`: at least 32 random characters, different per
    environment (generate one in your password manager). It signs player
    cookies and per-day IP keys. Changing it signs everyone out of their
    history, so keep it stable.
  - `SITE_URL`: the public origin, e.g. `https://witcheck.example`, for
    link-preview images. On Vercel it falls back to the production domain
    (previews use their own URL); elsewhere set it. Never taken from the
    request's Host header.
  - `CRON_SECRET`: at least 32 random characters (from your password
    manager). Without it the daily jobs route stays off (a 404).
  - Optional: `DATABASE_POOL_MAX`, `RATE_LIMIT_PLAYER_PER_MINUTE`,
    `RATE_LIMIT_IP_PER_MINUTE`.
  - Never set `DATABASE_ENV=test` on a host: with `COUNT_ALL_GAMES` it would
    count every game.
  - Never set `COUNT_ALL_GAMES` in production (it only works with a test
    database, for end-to-end tests).
- [ ] No model API keys and no `DATABASE_URL_DIRECT` in the host's
      environment (CLAUDE.md rule 4).
- [ ] Production and preview deployments point at different databases.
- [ ] After deploying, check a page's response headers include
      `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff`.
- [ ] Search engines (lib/seo.ts): only the live site is indexable
      (`VERCEL_ENV=production`, or a production build with `SITE_URL`);
      previews answer `robots.txt` with `Disallow: /` and mark every page
      `noindex`. After launch, open `https://witcheck.io/robots.txt` and
      check it allows `/` and names the sitemap, then submit
      `https://witcheck.io/sitemap.xml` in Google Search Console (and Bing
      Webmaster Tools if you like). `/llms.txt` summarises the site for AI
      tools; keep it in step with the pages.
- [ ] One address for the site: set `SITE_URL=https://witcheck.io` in
      Production, and in Vercel → Domains add `www.witcheck.io` redirecting
      to `witcheck.io`. The main pages name `witcheck.io` as their canonical
      address, so the `*.vercel.app` copy and `www` aren't indexed as
      duplicates.
- [ ] Share counts: the app counts native shares, copied text and copied
      links in the `counters` table (`shares:<kind>` all-time,
      `day:<YYYY-MM-DD>:shares:<kind>` per day). Read them as the owner, e.g.
      `select key, value from counters where key like '%shares:%' order by key;`
      These count share actions (every tap, up to 20 a minute per IP), not
      people: divided by finished games they give share actions per game,
      not the share of players who shared.
- [ ] Vercel Web Analytics: switch it on under Project → Analytics. The app
      already includes it (`@vercel/analytics`); it counts page views by path
      only, with no cookies, and reports nothing until it's switched on.
- [ ] Vercel Firewall: rate-limit rules for page and API GETs per IP (the
      app limits only submits and pilot starts).
- [ ] Supabase: a disk-usage alert on the production project (a full disk
      turns the database read-only, which stops the game).
- [ ] Migration 0012 caps the app role's queries (`statement_timeout` 5 s,
      idle in a transaction 15 s); it applies to new connections, so
      redeploy after migrating.

- [ ] Daily jobs (`.github/workflows/daily.yml`, 18:00 UTC on a Linux
      runner). Set these **at launch, not before**: once they're set, the job
      fails every day until production has published days.
  - `CRON_SECRET` in the host's Production environment (above), and in
    GitHub → Settings → Secrets and variables → Actions, the repository
    secrets `SITE_URL` (the production address) and `CRON_SECRET` (the same
    value). Without them the job skips with a warning.
  - Turn on email for failed workflows: GitHub → Settings → Notifications →
    Actions. The alert is that email.
  - Test it once from the Actions tab ("Daily jobs" → Run workflow) while
    tomorrow is still unpublished: a **red** run whose log says "no published
    day with a par" means the job works, and you should get the email. Green
    means tomorrow is ready.
  - Each run prunes expired rate-limit rows (hashed IPs) and per-IP counting
    rows older than yesterday. It fails when tomorrow (UTC) has no published
    day with a par: schedule and publish it before 00:00 UTC.
  - GitHub may disable scheduled workflows in a repository with no activity
    for a long time; if runs stop, re-enable it in the Actions tab.

## 4. Content

- [ ] Real bot results imported for the boss: `pnpm eval:import --yes`
      (pipeline/README.md). Every approved puzzle needs them, because the
      scheduler can pick any of them.
- [ ] No day with a par of 6: nobody can beat it. `daily:schedule` and
      `daily:set-par` warn about one.
- [ ] Days scheduled at least a week ahead: `pnpm daily:schedule --date …`
      (unpublished), then `pnpm daily:set-par --date … --publish` once the
      boss's results are in. A day cannot be published without a par.
- [ ] No fake bosses in production: `--fake-runs` refuses to run against a
      database marked `production`.

## 5. Player suggestions

- [ ] Have the consent line on `/suggest` checked before launch (the owner kept
      the wording on 2026-12-15 and removed its `[CHECK WORDING]` tag): it grants WitCheck the right to adapt and publish ideas.
- [ ] Deletion requests: a player can only be identified by their cookie ID.
      To delete someone's suggestions, find their `player` ID in
      `pnpm submissions list` and delete those rows as the owner (unlink any puzzle that uses one first:
      set its `submission_id` and `submitter_player_id` to null).

## 6. Feedback

- [ ] Read the feedback queue regularly before and after launch:
      `pnpm feedback list --status new` (puzzle reports are grouped by
      puzzle, most-reported first), then `pnpm feedback set <id> done`.
- [ ] Deletion requests work as for suggestions: find the `player` ID in
      `pnpm feedback list` and delete those rows as the owner.

## 7. Pilot

- [ ] The playtest is invite-only: set `PILOT_TOKEN` where testers should
      play (the preview) and share `/pilot?t=<token>`. Leave it unset in
      production, which keeps `/pilot` a 404.

- [ ] Exclude your own and any automated test playtests before reading the
      report: `pnpm pilot:exclude <session…> --reason "test"`, then
      `pnpm pilot:report`. Undo with `--undo`.

## Known limits at launch

- Rate-limit keys store plain SHA-256 hashes of IPs (accepted, DECISIONS.md).
  They're pruned on about 1 request in 50 and by the daily job (§3): about a
  day for answer limits, up to about two days for the day-long suggestion and
  feedback limits.
- The importer skips new runs for a boss whose day already has its par (the
  par is frozen; DECISIONS.md). Import a boss's runs before `daily:set-par`.
- Daily payload is read from the database on every request (no caching yet).
- No script CSP: a nonce CSP needs every page rendered per request, which
  our prerendered static shells don't allow. The CSP sets `frame-ancestors`,
  `object-src`, `base-uri` and `form-action`; inline puzzle SVGs are rebuilt
  from an allowlist (DECISIONS.md).
- Feedback has no reply channel: there's no email, by design.
- Unknown share links (`/s/<id>`) show the not-found page with status 200 in
  browsers, because the page streams; link-preview bots get a 404.
- The missing-day alert runs once a day at 18:00 UTC (§3), and GitHub can
  start scheduled runs late; it's an email, not a page.
