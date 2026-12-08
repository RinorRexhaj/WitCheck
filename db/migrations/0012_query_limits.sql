CREATE INDEX "daily_player_results_puzzle_day_idx" ON "daily_player_results" USING btree ("puzzle_day");--> statement-breakpoint
-- "Players today" is now a counter, bumped on a player's first answer of the
-- day (lib/api/submit.ts). Backfill it for days already played.
INSERT INTO counters (key, value)
SELECT 'day:' || to_char(puzzle_day, 'YYYY-MM-DD') || ':players', count(DISTINCT player_id)
FROM submissions
GROUP BY puzzle_day
ON CONFLICT (key) DO NOTHING;
--> statement-breakpoint
-- No app query should run for seconds or hold a transaction open: cap both
-- for the app role (security review M4). Applies to new connections.
ALTER ROLE witcheck_app SET statement_timeout = '5s';
--> statement-breakpoint
ALTER ROLE witcheck_app SET idle_in_transaction_session_timeout = '15s';
