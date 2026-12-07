CREATE TABLE "pilot_responses" (
	"session_id" uuid NOT NULL,
	"puzzle_id" uuid NOT NULL,
	"choice" text NOT NULL,
	"is_correct" boolean NOT NULL,
	"ms" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pilot_responses_pkey" PRIMARY KEY("session_id","puzzle_id"),
	CONSTRAINT "pilot_responses_ms_check" CHECK ("pilot_responses"."ms" >= 0)
);
--> statement-breakpoint
ALTER TABLE "pilot_responses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "pilot_session_puzzles" (
	"session_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"puzzle_id" uuid NOT NULL,
	CONSTRAINT "pilot_session_puzzles_pkey" PRIMARY KEY("session_id","position"),
	CONSTRAINT "pilot_session_puzzles_puzzle_unique" UNIQUE("session_id","puzzle_id"),
	CONSTRAINT "pilot_session_puzzles_position_check" CHECK ("pilot_session_puzzles"."position" >= 1)
);
--> statement-breakpoint
ALTER TABLE "pilot_session_puzzles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "pilot_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "pilot_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pilot_responses" ADD CONSTRAINT "pilot_responses_session_puzzle_fk" FOREIGN KEY ("session_id","puzzle_id") REFERENCES "public"."pilot_session_puzzles"("session_id","puzzle_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pilot_session_puzzles" ADD CONSTRAINT "pilot_session_puzzles_session_id_pilot_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."pilot_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pilot_session_puzzles" ADD CONSTRAINT "pilot_session_puzzles_puzzle_id_puzzles_id_fk" FOREIGN KEY ("puzzle_id") REFERENCES "public"."puzzles"("id") ON DELETE no action ON UPDATE no action;