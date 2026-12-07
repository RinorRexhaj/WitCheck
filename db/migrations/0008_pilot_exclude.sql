ALTER TABLE "pilot_sessions" ADD COLUMN "excluded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pilot_sessions" ADD COLUMN "excluded_reason" text;