import { NextResponse, type NextRequest } from "next/server";

import { PLAYER_COOKIE, isPlayerId, playerCookieOptions } from "@/lib/player";

/**
 * Issues the anonymous player cookie on first visit. The new ID is also set
 * on the forwarded request, so the very first render and route handler see
 * it. No database writes here: the `players` row is created on first submit.
 */
export function proxy(request: NextRequest) {
  if (isPlayerId(request.cookies.get(PLAYER_COOKIE)?.value)) {
    return NextResponse.next();
  }

  const playerId = crypto.randomUUID();
  request.cookies.set(PLAYER_COOKIE, playerId);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(
    PLAYER_COOKIE,
    playerId,
    playerCookieOptions(process.env.NODE_ENV === "production"),
  );
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|api/og|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|woff2?)$).*)",
  ],
};
