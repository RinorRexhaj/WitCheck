-- Integrity rules that drizzle-kit does not generate. Portable across Supabase,
-- plain Postgres and PGlite.

-- model_runs are immutable records (CLAUDE.md rule 3): new runs are inserted,
-- existing rows are never updated, deleted or truncated.
CREATE OR REPLACE FUNCTION "public"."reject_model_run_changes"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'model_runs rows are immutable; insert a new run instead'
    USING ERRCODE = 'restrict_violation';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "model_runs_immutable"
  BEFORE UPDATE OR DELETE ON "public"."model_runs"
  FOR EACH ROW EXECUTE FUNCTION "public"."reject_model_run_changes"();
--> statement-breakpoint
CREATE TRIGGER "model_runs_no_truncate"
  BEFORE TRUNCATE ON "public"."model_runs"
  FOR EACH STATEMENT EXECUTE FUNCTION "public"."reject_model_run_changes"();
--> statement-breakpoint
-- Supabase's Data API roles get no direct access to the app's tables. Every
-- table also has RLS enabled with no policies (0000_init.sql). The roles only
-- exist on Supabase, so this is skipped elsewhere.
DO $$
DECLARE
  api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', api_role);
      EXECUTE format('REVOKE ALL ON FUNCTION public.reject_model_run_changes() FROM %I', api_role);
    END IF;
  END LOOP;
END
$$;
