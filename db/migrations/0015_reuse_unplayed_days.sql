ALTER TABLE "daily_set_rounds" DROP CONSTRAINT "daily_set_rounds_puzzle_id_unique";--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "tester_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "daily_set_rounds_puzzle_id_idx" ON "daily_set_rounds" USING btree ("puzzle_id");--> statement-breakpoint
-- Whether someone answered a round of this day (DECISIONS.md, 2026-12-15).
-- Testers don't count, but only if they were marked before the day ended:
-- once a day is over its answer never changes to "unplayed", because the
-- archive may already have shown its answers.
CREATE FUNCTION "public"."day_was_played"("day" date) RETURNS boolean
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.submissions s
    JOIN public.players p ON p.id = s.player_id
    WHERE s.puzzle_day = $1
      AND (p.tester_at IS NULL OR p.tester_at >= (($1 + 1)::timestamp AT TIME ZONE 'UTC'))
  );
$$;
--> statement-breakpoint
-- Replaces the "a puzzle is used once" constraint: a puzzle may return only
-- when every other day it is on is over, unplayed and at least 14 days away
-- (REUSE_COOLDOWN_DAYS in db/schedule.ts). Locking the puzzle row makes two
-- schedules of the same puzzle take turns.
CREATE FUNCTION "public"."reject_puzzle_reuse"() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  clash date;
BEGIN
  PERFORM 1 FROM public.puzzles WHERE id = NEW.puzzle_id FOR UPDATE;
  SELECT r.puzzle_day INTO clash
  FROM public.daily_set_rounds r
  WHERE r.puzzle_id = NEW.puzzle_id
    AND (r.puzzle_day, r.round) <> (NEW.puzzle_day, NEW.round)
    -- On an update, the row's own old place is not another use.
    AND (TG_OP = 'INSERT' OR (r.puzzle_day, r.round) <> (OLD.puzzle_day, OLD.round))
    AND (
      r.puzzle_day >= (now() AT TIME ZONE 'UTC')::date
      OR abs(r.puzzle_day - NEW.puzzle_day) < 14
      OR public.day_was_played(r.puzzle_day)
    )
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'puzzle % can''t be used on %: it is on %, which is not over, was played or is less than 14 days away', NEW.puzzle_id, NEW.puzzle_day, clash
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "daily_set_rounds_puzzle_reuse"
  BEFORE INSERT OR UPDATE ON "public"."daily_set_rounds"
  FOR EACH ROW EXECUTE FUNCTION "public"."reject_puzzle_reuse"();
--> statement-breakpoint
REVOKE ALL ON FUNCTION "public"."day_was_played"(date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "public"."day_was_played"(date) TO witcheck_app;
--> statement-breakpoint
DO $$
DECLARE
  api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION public.day_was_played(date) FROM %I', api_role);
      EXECUTE format('REVOKE ALL ON FUNCTION public.reject_puzzle_reuse() FROM %I', api_role);
    END IF;
  END LOOP;
END
$$;
