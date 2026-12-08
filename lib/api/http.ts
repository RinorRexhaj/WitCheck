import "server-only";

import { NextResponse, type NextRequest } from "next/server";

import { apiError, type ApiResult } from "@/lib/contracts/api";
import { getDb } from "@/lib/db";
import {
  PLAYER_COOKIE,
  playerSecret,
  readPlayer,
  type PlayerIdentity,
} from "@/lib/player";
import type { RateLimiter } from "@/lib/rate-limit";
import { PostgresRateLimiter } from "@/lib/rate-limit/postgres";

let limiter: RateLimiter | undefined;

/**
 * The rate limiter for submits and playtests, shared by every server
 * instance through Postgres. Keys are prefixed by purpose (`submit:`,
 * `pilot:`), so one limiter serves all routes.
 */
export function sharedLimiter(): RateLimiter {
  limiter ??= new PostgresRateLimiter(getDb());
  return limiter;
}

/** The verified player from a request's signed cookie, if any. */
export async function playerFrom(
  request: NextRequest,
): Promise<PlayerIdentity | null> {
  return readPlayer(request.cookies.get(PLAYER_COOKIE)?.value, playerSecret());
}

export async function playerIdFrom(
  request: NextRequest,
): Promise<string | null> {
  return (await playerFrom(request))?.id ?? null;
}

/**
 * Rejects requests a browser would only send cross-site or as a "simple"
 * (preflight-free) request: a body that isn't JSON gets 415, a cross-site
 * `Sec-Fetch-Site` or a foreign `Origin` gets 403 (security review M1).
 * Returns null when the request may proceed.
 */
export function rejectUnsafePost(request: NextRequest): NextResponse | null {
  const type = request.headers.get("content-type") ?? "";
  if (!/^application\/json\b/i.test(type))
    return toResponse(apiError(415, "unsupported_media_type"));
  const site = request.headers.get("sec-fetch-site");
  if (site === "cross-site") return toResponse(apiError(403, "forbidden"));
  const origin = request.headers.get("origin");
  if (origin) {
    const host =
      request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    let originHost: string | null = null;
    try {
      originHost = new URL(origin).host;
    } catch {
      originHost = null;
    }
    if (!host || originHost !== host)
      return toResponse(apiError(403, "forbidden"));
  }
  return null;
}

export function toResponse<T>(
  result: ApiResult<T>,
  cacheControl = "no-store",
): NextResponse {
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { "Cache-Control": cacheControl, ...result.headers },
  });
}
