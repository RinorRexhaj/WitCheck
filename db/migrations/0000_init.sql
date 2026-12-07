CREATE TABLE "counters" (
	"key" text PRIMARY KEY NOT NULL,
	"value" bigint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "counters" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "daily_player_results" (
	"player_id" uuid NOT NULL,
	"puzzle_day" date NOT NULL,
	"score" integer NOT NULL,
	"bot_par" integer NOT NULL,
	"beat_boss" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_player_results_pkey" PRIMARY KEY("player_id","puzzle_day"),
	CONSTRAINT "daily_player_results_counts_check" CHECK ("daily_player_results"."score" >= 0 and "daily_player_results"."bot_par" >= 0)
);
--> statement-breakpoint
ALTER TABLE "daily_player_results" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "daily_set_rounds" (
	"puzzle_day" date NOT NULL,
	"round" smallint NOT NULL,
	"puzzle_id" uuid NOT NULL,
	CONSTRAINT "daily_set_rounds_pkey" PRIMARY KEY("puzzle_day","round"),
	CONSTRAINT "daily_set_rounds_puzzle_id_unique" UNIQUE("puzzle_id"),
	CONSTRAINT "daily_set_rounds_round_check" CHECK ("daily_set_rounds"."round" between 1 and 5)
);
--> statement-breakpoint
ALTER TABLE "daily_set_rounds" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "daily_sets" (
	"puzzle_day" date PRIMARY KEY NOT NULL,
	"game_number" integer NOT NULL,
	"boss_model_id" text NOT NULL,
	"bot_par" integer,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_sets_game_number_unique" UNIQUE("game_number"),
	CONSTRAINT "daily_sets_game_number_check" CHECK ("daily_sets"."game_number" >= 0),
	CONSTRAINT "daily_sets_bot_par_check" CHECK ("daily_sets"."bot_par" is null or "daily_sets"."bot_par" >= 0)
);
--> statement-breakpoint
ALTER TABLE "daily_sets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "model_results" (
	"puzzle_id" uuid NOT NULL,
	"model_id" text NOT NULL,
	"runs" integer NOT NULL,
	"correct" integer NOT NULL,
	"unparseable" integer DEFAULT 0 NOT NULL,
	"modal_wrong_answer" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "model_results_pkey" PRIMARY KEY("puzzle_id","model_id"),
	CONSTRAINT "model_results_counts_check" CHECK ("model_results"."runs" >= 0 and "model_results"."correct" >= 0 and "model_results"."unparseable" >= 0 and "model_results"."correct" + "model_results"."unparseable" <= "model_results"."runs")
);
--> statement-breakpoint
ALTER TABLE "model_results" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "model_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"puzzle_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"model_id" text NOT NULL,
	"settings" jsonb NOT NULL,
	"input_hash" text NOT NULL,
	"batch_id" text NOT NULL,
	"run_index" integer NOT NULL,
	"raw_response" text NOT NULL,
	"parsed_answer" text,
	"parse_status" text NOT NULL,
	"is_correct" boolean,
	"input_tokens" integer NOT NULL,
	"output_tokens" integer NOT NULL,
	"run_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "model_runs_batch_run_unique" UNIQUE("puzzle_id","model_id","batch_id","run_index"),
	CONSTRAINT "model_runs_parse_status_check" CHECK ("model_runs"."parse_status" in ('parsed', 'unparseable')),
	CONSTRAINT "model_runs_grade_check" CHECK (("model_runs"."parse_status" = 'parsed' and "model_runs"."parsed_answer" is not null and "model_runs"."is_correct" is not null) or ("model_runs"."parse_status" = 'unparseable' and "model_runs"."is_correct" is null)),
	CONSTRAINT "model_runs_settings_check" CHECK (jsonb_typeof("model_runs"."settings") = 'object' and "model_runs"."settings" ?& array['reasoning', 'max_tokens', 'system_prompt']),
	CONSTRAINT "model_runs_counts_check" CHECK ("model_runs"."run_index" >= 0 and "model_runs"."input_tokens" >= 0 and "model_runs"."output_tokens" >= 0)
);
--> statement-breakpoint
ALTER TABLE "model_runs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "models" (
	"model_id" text PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"display_name" text NOT NULL,
	"tier" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "models_tier_check" CHECK ("models"."tier" in ('lightweight', 'balanced', 'flagship'))
);
--> statement-breakpoint
ALTER TABLE "models" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "players" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid
);
--> statement-breakpoint
ALTER TABLE "players" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "puzzles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"round_type" text NOT NULL,
	"prompt" text NOT NULL,
	"options" jsonb NOT NULL,
	"answer_key" text NOT NULL,
	"assets" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"generator" jsonb,
	"source_note" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "puzzles_round_type_check" CHECK ("puzzles"."round_type" in ('physics', 'altered_classic', 'shell_game', 'grid_rule', 'predict_bot')),
	CONSTRAINT "puzzles_status_check" CHECK ("puzzles"."status" in ('draft', 'approved', 'published', 'retired')),
	CONSTRAINT "puzzles_options_array_check" CHECK (jsonb_typeof("puzzles"."options") = 'array'),
	CONSTRAINT "puzzles_answer_in_options_check" CHECK ("puzzles"."options" @> jsonb_build_array(jsonb_build_object('key', "puzzles"."answer_key")))
);
--> statement-breakpoint
ALTER TABLE "puzzles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "submissions" (
	"player_id" uuid NOT NULL,
	"puzzle_day" date NOT NULL,
	"round" smallint NOT NULL,
	"choice" text NOT NULL,
	"is_correct" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "submissions_pkey" PRIMARY KEY("player_id","puzzle_day","round"),
	CONSTRAINT "submissions_round_check" CHECK ("submissions"."round" between 1 and 5)
);
--> statement-breakpoint
ALTER TABLE "submissions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "daily_player_results" ADD CONSTRAINT "daily_player_results_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_player_results" ADD CONSTRAINT "daily_player_results_puzzle_day_daily_sets_puzzle_day_fk" FOREIGN KEY ("puzzle_day") REFERENCES "public"."daily_sets"("puzzle_day") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_set_rounds" ADD CONSTRAINT "daily_set_rounds_puzzle_day_daily_sets_puzzle_day_fk" FOREIGN KEY ("puzzle_day") REFERENCES "public"."daily_sets"("puzzle_day") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_set_rounds" ADD CONSTRAINT "daily_set_rounds_puzzle_id_puzzles_id_fk" FOREIGN KEY ("puzzle_id") REFERENCES "public"."puzzles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_sets" ADD CONSTRAINT "daily_sets_boss_model_id_models_model_id_fk" FOREIGN KEY ("boss_model_id") REFERENCES "public"."models"("model_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "model_results" ADD CONSTRAINT "model_results_puzzle_id_puzzles_id_fk" FOREIGN KEY ("puzzle_id") REFERENCES "public"."puzzles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "model_results" ADD CONSTRAINT "model_results_model_id_models_model_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."models"("model_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "model_runs" ADD CONSTRAINT "model_runs_puzzle_id_puzzles_id_fk" FOREIGN KEY ("puzzle_id") REFERENCES "public"."puzzles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "model_runs" ADD CONSTRAINT "model_runs_model_id_models_model_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."models"("model_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_round_fk" FOREIGN KEY ("puzzle_day","round") REFERENCES "public"."daily_set_rounds"("puzzle_day","round") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "model_runs_puzzle_model_idx" ON "model_runs" USING btree ("puzzle_id","model_id");--> statement-breakpoint
CREATE INDEX "submissions_puzzle_day_idx" ON "submissions" USING btree ("puzzle_day");