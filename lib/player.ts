/**
 * Anonymous player identity: a random UUID in an httpOnly cookie, issued by
 * proxy.ts and signed with an HMAC (DECISIONS.md, 2026-12-08), so a script
 * can't simply invent IDs and the server knows when an ID was issued.
 * Cookie value: `<uuid>.<issued-at seconds>.<signature>`.
 *
 * Treat the ID like a password: never put it in URLs or share cards.
 * Uses Web Crypto only, so proxy.ts and server code can both import it.
 */
export const PLAYER_COOKIE = "wc_pid";

/** Browsers cap cookie lifetimes at 400 days. */
export const PLAYER_COOKIE_MAX_AGE = 400 * 24 * 60 * 60;

/** Used only outside production when PLAYER_COOKIE_SECRET is unset. */
const DEV_SECRET = "witcheck-dev-only-player-cookie-secret";

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export type PlayerIdentity = {
  id: string;
  /** When the ID was first issued (epoch ms). */
  issuedAt: number;
};

export function isPlayerId(value: unknown): value is string {
  return typeof value === "string" && UUID_V4.test(value);
}

/**
 * The signing secret. Production requires PLAYER_COOKIE_SECRET (checked at
 * start-up by lib/env); elsewhere a fixed development secret is used.
 */
export function playerSecret(
  env: Record<string, string | undefined> = process.env,
): string {
  const secret = env.PLAYER_COOKIE_SECRET;
  if (secret) return secret;
  if (env.NODE_ENV === "production")
    throw new Error("PLAYER_COOKIE_SECRET is required in production.");
  return DEV_SECRET;
}

const encoder = new TextEncoder();

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(message),
  );
  // base64url, 43 characters
  return btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** Compares two strings without leaking where they differ. */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** The cookie value for an ID issued at `issuedAt` (epoch ms). */
export async function signPlayer(
  id: string,
  issuedAt: number,
  secret: string,
): Promise<string> {
  const seconds = Math.floor(issuedAt / 1000);
  return `${id}.${seconds}.${await hmac(secret, `${id}.${seconds}`)}`;
}

/** The verified identity in a cookie value, or null if unsigned or forged. */
export async function readPlayer(
  value: string | undefined | null,
  secret: string,
): Promise<PlayerIdentity | null> {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const [id, seconds, signature] = parts as [string, string, string];
  if (!isPlayerId(id) || !/^\d{1,12}$/.test(seconds)) return null;
  const expected = await hmac(secret, `${id}.${seconds}`);
  if (!timingSafeEqual(signature, expected)) return null;
  return { id, issuedAt: Number(seconds) * 1000 };
}

export function playerCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: PLAYER_COOKIE_MAX_AGE,
  };
}
