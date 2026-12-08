/**
 * The /pilot playtest is invite-only (DECISIONS.md, 2026-12-08; security
 * review M8): testers get a link `/pilot?t=<PILOT_TOKEN>`, which sets an
 * httpOnly cookie holding a hash of the token. Without a valid cookie the
 * pilot pages and API answer 404.
 *
 * With PILOT_TOKEN unset the pilot is closed in production and open in
 * development. Web Crypto only, so proxy.ts can use it.
 */
export const PILOT_COOKIE = "wc_pilot";
export const PILOT_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

type Env = Record<string, string | undefined>;

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** The pilot is open to everyone (development without a token). */
export function pilotIsOpen(env: Env = process.env): boolean {
  return !env.PILOT_TOKEN && env.NODE_ENV !== "production";
}

/** The cookie value for a correct invite token, or null. */
export async function pilotCookieFor(
  token: string | null,
  env: Env = process.env,
): Promise<string | null> {
  const expected = env.PILOT_TOKEN;
  if (!expected || !token) return null;
  const [given, wanted] = await Promise.all([sha256(token), sha256(expected)]);
  return timingSafeEqual(given, wanted) ? wanted : null;
}

/** Whether a request's pilot cookie grants access. */
export async function hasPilotAccess(
  cookie: string | undefined,
  env: Env = process.env,
): Promise<boolean> {
  if (pilotIsOpen(env)) return true;
  if (!env.PILOT_TOKEN || !cookie) return false;
  return timingSafeEqual(cookie, await sha256(env.PILOT_TOKEN));
}
