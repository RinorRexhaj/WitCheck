-- Least-privilege role for the web app (DECISIONS.md, 2026-12-07). The app
-- connects as `witcheck_app`; migrations, the seed, the scheduler and the
-- pipeline keep using the owner role. The role is created without a login:
-- give it one by hand (docs/LAUNCH.md), never in a migration.
--
-- Every table has row-level security on with no policies, so the role gets
-- one policy per command it is granted. db/app-role.test.ts checks that the
-- grants and policies match exactly and that every table is covered.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'witcheck_app') THEN
    CREATE ROLE witcheck_app NOLOGIN;
  END IF;
END
$$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO witcheck_app;
--> statement-breakpoint
-- Read access for everything the app shows or grades with.
GRANT SELECT ON
  public.counters,
  public.daily_player_results,
  public.daily_set_rounds,
  public.daily_sets,
  public.model_results,
  public.model_runs,
  public.models,
  public.pilot_responses,
  public.pilot_session_puzzles,
  public.pilot_sessions,
  public.players,
  public.puzzles,
  public.rate_limits,
  public.submissions
TO witcheck_app;
--> statement-breakpoint
-- Writes: new players, answers, day results and playtests; tallies and rate
-- limits. Nothing may change puzzles, answers, model runs or daily sets.
GRANT INSERT ON
  public.daily_player_results,
  public.pilot_responses,
  public.pilot_session_puzzles,
  public.pilot_sessions,
  public.players,
  public.submissions
TO witcheck_app;
--> statement-breakpoint
GRANT INSERT, UPDATE ON public.counters TO witcheck_app;
--> statement-breakpoint
GRANT UPDATE (finished_at) ON public.pilot_sessions TO witcheck_app;
--> statement-breakpoint
GRANT INSERT, UPDATE, DELETE ON public.rate_limits TO witcheck_app;
--> statement-breakpoint
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'counters', 'daily_player_results', 'daily_set_rounds', 'daily_sets',
    'model_results', 'model_runs', 'models', 'pilot_responses',
    'pilot_session_puzzles', 'pilot_sessions', 'players', 'puzzles',
    'rate_limits', 'submissions'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY witcheck_app_select ON public.%I FOR SELECT TO witcheck_app USING (true)', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY[
    'counters', 'daily_player_results', 'pilot_responses',
    'pilot_session_puzzles', 'pilot_sessions', 'players', 'rate_limits',
    'submissions'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY witcheck_app_insert ON public.%I FOR INSERT TO witcheck_app WITH CHECK (true)', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['counters', 'pilot_sessions', 'rate_limits'] LOOP
    EXECUTE format(
      'CREATE POLICY witcheck_app_update ON public.%I FOR UPDATE TO witcheck_app USING (true) WITH CHECK (true)', t);
  END LOOP;
  EXECUTE 'CREATE POLICY witcheck_app_delete ON public.rate_limits FOR DELETE TO witcheck_app USING (true)';
END
$$;
