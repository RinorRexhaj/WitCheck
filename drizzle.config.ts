import { defineConfig } from "drizzle-kit";

// Only used to generate SQL migrations from db/schema.ts (`pnpm db:generate`).
// Migrations are applied by db/migrate.ts, so no credentials are needed here.
export default defineConfig({
  dialect: "postgresql",
  schema: "./db/schema.ts",
  out: "./db/migrations",
  strict: true,
  verbose: true,
});
