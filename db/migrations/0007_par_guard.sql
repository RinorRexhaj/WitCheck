ALTER TABLE "daily_sets" ADD CONSTRAINT "daily_sets_published_needs_par" CHECK ("daily_sets"."published_at" is null or "daily_sets"."bot_par" is not null);--> statement-breakpoint
-- A day's par is set once: players' results were scored against it. Null to
-- a value is allowed (pnpm daily:set-par); any later change is refused.
CREATE OR REPLACE FUNCTION "public"."reject_bot_par_change"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.bot_par IS NOT NULL AND NEW.bot_par IS DISTINCT FROM OLD.bot_par THEN
    RAISE EXCEPTION 'daily_sets.bot_par for % is already %; a par never changes', OLD.puzzle_day, OLD.bot_par
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "daily_sets_par_set_once"
  BEFORE UPDATE OF "bot_par" ON "public"."daily_sets"
  FOR EACH ROW EXECUTE FUNCTION "public"."reject_bot_par_change"();
--> statement-breakpoint
DO $$
DECLARE
  api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION public.reject_bot_par_change() FROM %I', api_role);
    END IF;
  END LOOP;
END
$$;
