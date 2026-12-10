import { NextResponse, type NextRequest } from "next/server";

import {
  PILOT_COOKIE,
  PILOT_COOKIE_MAX_AGE,
  hasPilotAccess,
  pilotCookieFor,
} from "@/lib/pilot-access";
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
/** Invite-only /pilot: a valid `?t=` sets the pilot cookie; else 404. */
async function pilotGate(request: NextRequest): Promise<NextResponse | null> {
  const { pathname, searchParams } = request.nextUrl;
  if (pathname !== "/pilot" && !pathname.startsWith("/pilot/")) return null;
  const token = searchParams.get("t");
  if (token !== null) {
    const value = await pilotCookieFor(token);
    if (!value) return notFound(request);
    // Drop the token from the address bar and history.
    const clean = request.nextUrl.clone();
    clean.searchParams.delete("t");
    const response = NextResponse.redirect(clean);
    response.cookies.set(PILOT_COOKIE, value, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: PILOT_COOKIE_MAX_AGE,
    });
    return response;
  }
  if (await hasPilotAccess(request.cookies.get(PILOT_COOKIE)?.value))
    return null;
  return notFound(request);
}

function notFound(request: NextRequest): NextResponse {
  // An unknown path renders app/not-found.tsx with status 404.
  return NextResponse.rewrite(new URL("/_pilot-closed", request.url));
}

export async function proxy(request: NextRequest) {
  const gate = await pilotGate(request);
  if (gate) return gate;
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
  // Files and metadata routes (robots, sitemap, llms.txt, the manifest,
  // icons, the preview image) never mint a player cookie: crawlers and link
  // unfurlers fetch them, and they can be cached publicly.
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon.ico|opengraph-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest|woff2?)$).*)",
  ],
};
