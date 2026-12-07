ALTER TABLE "model_results" DROP CONSTRAINT "model_results_counts_check";--> statement-breakpoint
ALTER TABLE "model_runs" DROP CONSTRAINT "model_runs_parse_status_check";--> statement-breakpoint
ALTER TABLE "model_runs" DROP CONSTRAINT "model_runs_grade_check";--> statement-breakpoint
ALTER TABLE "model_runs" ALTER COLUMN "input_tokens" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "model_runs" ALTER COLUMN "output_tokens" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "model_results" ADD COLUMN "refused" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
-- Existing rows are fake seed data; backfill through a temporary default (model_runs rows cannot be updated), then require every insert to state its source.
ALTER TABLE "model_runs" ADD COLUMN "source" text DEFAULT 'fake' NOT NULL;--> statement-breakpoint
ALTER TABLE "model_runs" ALTER COLUMN "source" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "model_runs" ADD COLUMN "model_id_verified" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "model_runs" ALTER COLUMN "model_id_verified" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "puzzles" ADD COLUMN "slug" text;--> statement-breakpoint
ALTER TABLE "puzzles" ADD COLUMN "answer_rule" text;--> statement-breakpoint
ALTER TABLE "puzzles" ADD CONSTRAINT "puzzles_slug_unique" UNIQUE("slug");--> statement-breakpoint
ALTER TABLE "model_results" ADD CONSTRAINT "model_results_counts_check" CHECK ("model_results"."runs" >= 0 and "model_results"."correct" >= 0 and "model_results"."unparseable" >= 0 and "model_results"."refused" >= 0 and "model_results"."correct" + "model_results"."unparseable" + "model_results"."refused" <= "model_results"."runs");--> statement-breakpoint
ALTER TABLE "model_runs" ADD CONSTRAINT "model_runs_source_check" CHECK ("model_runs"."source" in ('api_batch', 'manual_chat', 'fake'));--> statement-breakpoint
ALTER TABLE "model_runs" ADD CONSTRAINT "model_runs_parse_status_check" CHECK ("model_runs"."parse_status" in ('parsed', 'unparseable', 'refused'));--> statement-breakpoint
ALTER TABLE "model_runs" ADD CONSTRAINT "model_runs_grade_check" CHECK (("model_runs"."parse_status" = 'parsed' and "model_runs"."parsed_answer" is not null and "model_runs"."is_correct" is not null) or ("model_runs"."parse_status" in ('unparseable', 'refused') and "model_runs"."is_correct" is null));