import "server-only";

import { NextResponse, type NextRequest } from "next/server";

import type { ApiResult } from "@/lib/contracts/api";
import { PLAYER_COOKIE, isPlayerId } from "@/lib/player";
import { MemoryRateLimiter } from "@/lib/rate-limit";

/** One limiter per server instance. Swap for a shared store before launch. */
export const submitLimiter = new MemoryRateLimiter();

/** Playtest starts and answers (/pilot). */
export const pilotLimiter = new MemoryRateLimiter();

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
