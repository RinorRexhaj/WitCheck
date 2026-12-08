import "server-only";

import { z } from "zod";

import { TRUSTED_PROXY_PATTERN, type TrustedProxy } from "@/lib/request-ip";

/**
 * Server environment for the web app. Deliberately has no model API keys: the
 * app never calls model APIs (CLAUDE.md rule 4). `DATABASE_URL_DIRECT` is only
 * read by CLI scripts. `DATABASE_ENV` is a hint those scripts print, and the
 * submit route honours `COUNT_ALL_GAMES` only when it is `test`.
 */
const serverEnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\//, "must be a postgres:// connection string"),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(20).default(3),
  TRUSTED_PROXY: z
    .string()
    .regex(TRUSTED_PROXY_PATTERN, "must be vercel, x-real-ip, hops:N or none")
    .default("none")
    .transform((value) => value as TrustedProxy),
  /** Signs player cookies and per-day IP keys. Required in production. */
  PLAYER_COOKIE_SECRET: z.string().min(32).optional(),
  RATE_LIMIT_PLAYER_PER_MINUTE: z.coerce.number().int().min(1).default(10),
  RATE_LIMIT_IP_PER_MINUTE: z.coerce.number().int().min(1).default(30),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parseServerEnv(
  source: Record<string, string | undefined>,
): ServerEnv {
  // Production fails closed (security review H2): per-IP limits silently
  // switch off without a trusted proxy, and cookies need a real secret.
  if (source.NODE_ENV === "production") {
    const missing = ["TRUSTED_PROXY", "PLAYER_COOKIE_SECRET"].filter(
      (key) => !source[key],
    );
    if (missing.length)
      throw new Error(
        `Invalid server environment: ${missing.join(", ")} must be set in production (see docs/LAUNCH.md).`,
      );
  }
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
