CREATE TABLE "daily_counted_ips" (
	"puzzle_day" date NOT NULL,
	"ip_key" text NOT NULL,
	"games" integer NOT NULL,
	CONSTRAINT "daily_counted_ips_pkey" PRIMARY KEY("puzzle_day","ip_key"),
	CONSTRAINT "daily_counted_ips_games_check" CHECK ("daily_counted_ips"."games" >= 1)
);
--> statement-breakpoint
ALTER TABLE "daily_counted_ips" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "daily_player_results" ADD COLUMN "counted" boolean DEFAULT true NOT NULL;--> statement-breakpoint
-- The app counts games per IP per day and prunes old days (db/app-role.test.ts).
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_counted_ips TO witcheck_app;
--> statement-breakpoint
CREATE POLICY witcheck_app_select ON public.daily_counted_ips FOR SELECT TO witcheck_app USING (true);
--> statement-breakpoint
CREATE POLICY witcheck_app_insert ON public.daily_counted_ips FOR INSERT TO witcheck_app WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY witcheck_app_update ON public.daily_counted_ips FOR UPDATE TO witcheck_app USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY witcheck_app_delete ON public.daily_counted_ips FOR DELETE TO witcheck_app USING (true);
--> statement-breakpoint
DO $$
DECLARE
  api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.daily_counted_ips FROM %I', api_role);
    END IF;
  END LOOP;
END
$$;
