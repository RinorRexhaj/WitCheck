import type { NextRequest } from "next/server";

import { playerIdFrom, toResponse } from "@/lib/api/http";
import { handleRuns } from "@/lib/api/runs";
import { getDb } from "@/lib/db";

export async function GET(request: NextRequest) {
  const query = Object.fromEntries(request.nextUrl.searchParams);
  const result = await handleRuns(query, {
    db: getDb(),
    playerId: await playerIdFrom(request),
  });
  return toResponse(result);
}
