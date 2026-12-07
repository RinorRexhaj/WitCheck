/**
 * Anonymous player identity (V1): a random UUID in an httpOnly cookie, issued
 * by proxy.ts. Treat it like a password: never put it in URLs or share cards.
 * Dependency-free so proxy.ts can import it.
 */
export const PLAYER_COOKIE = "wc_pid";

/** Browsers cap cookie lifetimes at 400 days. */
export const PLAYER_COOKIE_MAX_AGE = 400 * 24 * 60 * 60;

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function isPlayerId(value: unknown): value is string {
  return typeof value === "string" && UUID_V4.test(value);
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
