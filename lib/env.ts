import "server-only";

import { z } from "zod";

/**
 * Server environment for the web app. Deliberately has no model API keys: the
 * app never calls model APIs (CLAUDE.md rule 4). `DATABASE_URL_DIRECT` and
 * `DATABASE_ENV` are only read by the migrate and seed scripts.
 */
const serverEnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\//, "must be a postgres:// connection string"),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(20).default(3),
  TRUSTED_PROXY: z.enum(["vercel", "none"]).default("none"),
  RATE_LIMIT_PLAYER_PER_MINUTE: z.coerce.number().int().min(1).default(10),
  RATE_LIMIT_IP_PER_MINUTE: z.coerce.number().int().min(1).default(30),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parseServerEnv(
  source: Record<string, string | undefined>,
): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    // Issues name the variable and the rule, never the value.
    const problems = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid server environment: ${problems}`);
  }
  return result.data;
}

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}
