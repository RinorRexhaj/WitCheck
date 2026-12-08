/**
 * Runs once when the server starts. In production it refuses to start
 * without an explicit TRUSTED_PROXY and a PLAYER_COOKIE_SECRET (security
 * review H2; lib/env checks the same on first use), and logs which header
 * per-IP rate limits and counting rely on. Never logs secret values.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const production = process.env.NODE_ENV === "production";
  const missing = ["TRUSTED_PROXY", "PLAYER_COOKIE_SECRET"].filter(
    (key) => !process.env[key],
  );
  if (production && missing.length)
    throw new Error(
      `${missing.join(", ")} must be set in production (see docs/LAUNCH.md).`,
    );
  const proxy = process.env.TRUSTED_PROXY ?? "none";
  console.log(
    proxy === "none"
      ? "WitCheck: TRUSTED_PROXY=none, so per-IP limits and counting are off; only per-player limits apply."
      : `WitCheck: client IPs come from TRUSTED_PROXY=${proxy}.`,
  );
}
