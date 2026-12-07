CREATE TABLE "shares" (
	"id" text PRIMARY KEY NOT NULL,
	"player_id" uuid NOT NULL,
	"puzzle_day" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shares_player_day_unique" UNIQUE("player_id","puzzle_day"),
	CONSTRAINT "shares_id_check" CHECK ("shares"."id" ~ '^[0-9A-Za-z]{10}$')
);
--> statement-breakpoint
ALTER TABLE "shares" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "shares" ADD CONSTRAINT "shares_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shares" ADD CONSTRAINT "shares_puzzle_day_daily_sets_puzzle_day_fk" FOREIGN KEY ("puzzle_day") REFERENCES "public"."daily_sets"("puzzle_day") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- The app may create and read shares (db/app-role.test.ts); Supabase's Data
-- API roles get nothing.
GRANT SELECT, INSERT ON public.shares TO witcheck_app;
--> statement-breakpoint
CREATE POLICY witcheck_app_select ON public.shares FOR SELECT TO witcheck_app USING (true);
--> statement-breakpoint
CREATE POLICY witcheck_app_insert ON public.shares FOR INSERT TO witcheck_app WITH CHECK (true);
--> statement-breakpoint
DO $$
DECLARE
  api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.shares FROM %I', api_role);
    END IF;
  END LOOP;
END
$$;
