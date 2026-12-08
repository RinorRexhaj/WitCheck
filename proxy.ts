import { NextResponse, type NextRequest } from "next/server";

import {
  PLAYER_COOKIE,
  isPlayerId,
  playerCookieOptions,
  playerSecret,
  readPlayer,
  signPlayer,
} from "@/lib/player";

/**
 * Issues the signed anonymous player cookie on page visits. A valid signed
 * cookie passes through; an old unsigned one keeps its ID and is signed now,
 * so no player loses their history; anything else gets a new ID. The new
 * value is also set on the forwarded request, so the very first render sees
 * it. API routes are not matched: they never mint identities (security
 * review M1), and the database is never written here.
 */
export async function proxy(request: NextRequest) {
  const secret = playerSecret();
  const current = request.cookies.get(PLAYER_COOKIE)?.value;
  if (await readPlayer(current, secret)) return NextResponse.next();

  const id = isPlayerId(current) ? current : crypto.randomUUID();
  const value = await signPlayer(id, Date.now(), secret);
  request.cookies.set(PLAYER_COOKIE, value);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(
    PLAYER_COOKIE,
    value,
    playerCookieOptions(process.env.NODE_ENV === "production"),
  );
  return response;
}

export const config = {
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|woff2?)$).*)",
  ],
};
