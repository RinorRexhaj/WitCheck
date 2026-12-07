import { createHash } from "node:crypto";

export type TrustedProxy = "vercel" | "none";

/**
 * The client IP, only when a trusted proxy sets `x-forwarded-for`. Off a
 * trusted proxy the header is client-controlled and spoofable, so it is
 * ignored and only the per-player limit applies.
 */
export function clientIp(
  headers: Headers,
  trustedProxy: TrustedProxy,
): string | null {
  if (trustedProxy !== "vercel") return null;
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return first ? first : null;
}

/**
 * IPs are only used as hashed rate-limit keys. The hash is plain SHA-256 and
 * is stored in `rate_limits` for the length of a window (plus up to about an
 * hour before pruning); an accepted limit (DECISIONS.md, 2026-12-07).
 */
export function hashIp(ip: string): string {
  return createHash("sha256").update(ip).digest("hex");
}
