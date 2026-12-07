import "server-only";

import { NextResponse, type NextRequest } from "next/server";

import type { ApiResult } from "@/lib/contracts/api";
import { getDb } from "@/lib/db";
import { PLAYER_COOKIE, isPlayerId } from "@/lib/player";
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

export function playerIdFrom(request: NextRequest): string | null {
  const value = request.cookies.get(PLAYER_COOKIE)?.value;
  return isPlayerId(value) ? value : null;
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
