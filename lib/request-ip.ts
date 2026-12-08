import { createHash, createHmac } from "node:crypto";

/**
 * Who sets the client IP, and so which header can be trusted:
 * - `vercel`: the first `x-forwarded-for` entry (Vercel overwrites it);
 * - `x-real-ip`: a proxy that sets `x-real-ip`;
 * - `hops:N`: N trusted proxies append to `x-forwarded-for`, so the client is
 *   the N-th entry from the right (the right-most untrusted one);
 * - `none`: no trusted proxy; the headers are spoofable and ignored, so only
 *   per-player limits apply. Production must choose explicitly (lib/env).
 */
export type TrustedProxy = "vercel" | "x-real-ip" | "none" | `hops:${number}`;

export const TRUSTED_PROXY_PATTERN = /^(vercel|x-real-ip|none|hops:[1-9]\d?)$/;

/** The client IP behind the configured proxy, or null. */
export function clientIp(
  headers: Headers,
  trustedProxy: TrustedProxy,
): string | null {
  let ip: string | undefined;
  if (trustedProxy === "vercel") {
    ip = headers.get("x-forwarded-for")?.split(",")[0];
  } else if (trustedProxy === "x-real-ip") {
    ip = headers.get("x-real-ip") ?? undefined;
  } else if (trustedProxy.startsWith("hops:")) {
    const hops = Number(trustedProxy.slice(5));
    const list = headers.get("x-forwarded-for")?.split(",") ?? [];
    ip = list[list.length - hops];
  }
  ip = ip?.trim();
  return ip ? ipBucket(ip) : null;
}

/** Expands an IPv6 address to its eight 16-bit groups, or null. */
function ipv6Groups(ip: string): string[] | null {
  const [head = "", tail, extra] = ip.split("::");
  if (extra !== undefined) return null;
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const missing = 8 - left.length - right.length;
  if (tail === undefined ? missing !== 0 : missing < 0) return null;
  const groups = [
    ...left,
    ...Array<string>(Math.max(0, missing)).fill("0"),
    ...right,
  ];
  if (!groups.every((g) => /^[0-9a-f]{1,4}$/i.test(g))) return null;
  return groups.map((g) => g.toLowerCase().replace(/^0+(?=.)/, ""));
}

/**
 * The unit limits and counting apply to: an IPv4 address as is, an IPv6
 * address by its /64 (one household or device usually owns a whole /64, so
 * per-address limits would be free to dodge; security review H1). IPv4-mapped
 * IPv6 addresses become plain IPv4.
 */
export function ipBucket(ip: string): string {
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip);
  if (mapped) return mapped[1]!;
  if (!ip.includes(":")) return ip;
  const groups = ipv6Groups(ip.replace(/%.*$/, ""));
  return groups ? `${groups.slice(0, 4).join(":")}::/64` : ip;
}

/**
 * IPs are only used as hashed rate-limit keys. The hash is plain SHA-256 and
 * is stored in `rate_limits` for the length of a window (plus up to about an
 * hour before pruning); an accepted limit (DECISIONS.md, 2026-12-07).
 */
export function hashIp(ip: string): string {
  return createHash("sha256").update(ip).digest("hex");
}

/**
 * The key for counting finished games per IP per day: an HMAC of the IP
 * bucket and the day with a server secret, so stored keys can't be linked
 * across days or reversed by brute force.
 */
export function dayIpKey(ip: string, day: string, secret: string): string {
  return createHmac("sha256", secret).update(`${day}|${ip}`).digest("hex");
}
