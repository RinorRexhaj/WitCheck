CREATE TABLE "puzzle_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"kind" text NOT NULL,
	"prompt" text NOT NULL,
	"options" jsonb NOT NULL,
	"answer_key" text NOT NULL,
	"explanation" text NOT NULL,
	"source_note" text,
	"credit_name" text,
	"status" text DEFAULT 'new' NOT NULL,
	"review_note" text,
	CONSTRAINT "puzzle_submissions_kind_check" CHECK ("puzzle_submissions"."kind" in ('physics', 'altered_classic', 'spatial', 'counting', 'other')),
	CONSTRAINT "puzzle_submissions_status_check" CHECK ("puzzle_submissions"."status" in ('new', 'accepted', 'rejected')),
	CONSTRAINT "puzzle_submissions_answer_key_check" CHECK ("puzzle_submissions"."answer_key" in ('A', 'B', 'C')),
	CONSTRAINT "puzzle_submissions_options_check" CHECK (jsonb_typeof("puzzle_submissions"."options") = 'array' and jsonb_array_length("puzzle_submissions"."options") = 3),
	CONSTRAINT "puzzle_submissions_lengths_check" CHECK (char_length("puzzle_submissions"."prompt") between 1 and 600 and char_length("puzzle_submissions"."explanation") between 1 and 400 and coalesce(char_length("puzzle_submissions"."source_note"), 0) <= 300 and coalesce(char_length("puzzle_submissions"."credit_name"), 0) <= 30)
);
--> statement-breakpoint
ALTER TABLE "puzzle_submissions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "puzzles" ADD COLUMN "credit" text;--> statement-breakpoint
ALTER TABLE "puzzles" ADD COLUMN "submission_id" uuid;--> statement-breakpoint
ALTER TABLE "puzzles" ADD COLUMN "submitter_player_id" uuid;--> statement-breakpoint
ALTER TABLE "puzzle_submissions" ADD CONSTRAINT "puzzle_submissions_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "puzzles" ADD CONSTRAINT "puzzles_submission_id_puzzle_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."puzzle_submissions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "puzzles" ADD CONSTRAINT "puzzles_submitter_player_id_players_id_fk" FOREIGN KEY ("submitter_player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Suggestions hold answers: the app may insert them, never read them back
-- (db/app-role.test.ts). Review happens offline as the owner.
GRANT INSERT ON public.puzzle_submissions TO witcheck_app;
--> statement-breakpoint
CREATE POLICY witcheck_app_insert ON public.puzzle_submissions FOR INSERT TO witcheck_app WITH CHECK (true);
--> statement-breakpoint
DO $$
DECLARE
  api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.puzzle_submissions FROM %I', api_role);
    END IF;
  END LOOP;
END
$$;
