CREATE TABLE "app_meta" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	CONSTRAINT "app_meta_environment_check" CHECK ("app_meta"."key" <> 'environment' or "app_meta"."value" in ('development', 'test', 'production'))
);
--> statement-breakpoint
ALTER TABLE "app_meta" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Set by hand per project, never here: insert into app_meta values ('environment', 'development').
-- The app may read it; only the owner writes it (db/app-role.test.ts).
GRANT SELECT ON public.app_meta TO witcheck_app;
--> statement-breakpoint
CREATE POLICY witcheck_app_select ON public.app_meta FOR SELECT TO witcheck_app USING (true);
--> statement-breakpoint
DO $$
DECLARE
  api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.app_meta FROM %I', api_role);
    END IF;
  END LOOP;
END
$$;
