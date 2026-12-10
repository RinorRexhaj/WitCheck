CREATE TABLE "feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"kind" text NOT NULL,
	"message" text NOT NULL,
	"page" text,
	"puzzle_day" date,
	"round" integer,
	"puzzle_id" uuid,
	"user_agent" text,
	"status" text DEFAULT 'new' NOT NULL,
	"review_note" text,
	CONSTRAINT "feedback_kind_check" CHECK ("feedback"."kind" in ('bug', 'puzzle', 'idea', 'other')),
	CONSTRAINT "feedback_status_check" CHECK ("feedback"."status" in ('new', 'triaged', 'done', 'wontfix')),
	CONSTRAINT "feedback_lengths_check" CHECK (char_length("feedback"."message") between 1 and 2000 and coalesce(char_length("feedback"."page"), 0) <= 200 and coalesce(char_length("feedback"."user_agent"), 0) <= 300),
	CONSTRAINT "feedback_page_check" CHECK ("feedback"."page" is null or "feedback"."page" like '/%'),
	CONSTRAINT "feedback_round_check" CHECK ("feedback"."round" is null or "feedback"."round" between 1 and 5),
	CONSTRAINT "feedback_puzzle_check" CHECK ("feedback"."puzzle_id" is null or ("feedback"."kind" = 'puzzle' and "feedback"."puzzle_day" is not null and "feedback"."round" is not null))
);
--> statement-breakpoint
ALTER TABLE "feedback" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_puzzle_id_puzzles_id_fk" FOREIGN KEY ("puzzle_id") REFERENCES "public"."puzzles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Feedback may hold personal details: the app may insert it, never read it
-- back (db/app-role.test.ts). Review happens offline as the owner.
GRANT INSERT ON public.feedback TO witcheck_app;
--> statement-breakpoint
CREATE POLICY witcheck_app_insert ON public.feedback FOR INSERT TO witcheck_app WITH CHECK (true);
--> statement-breakpoint
DO $$
DECLARE
  api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.feedback FROM %I', api_role);
    END IF;
  END LOOP;
END
$$;
