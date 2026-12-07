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

/** IPs are only used as hashed rate-limit keys and never stored. */
export function hashIp(ip: string): string {
  return createHash("sha256").update(ip).digest("hex");
}
