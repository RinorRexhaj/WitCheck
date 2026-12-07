import { connection } from "next/server";

import { toResponse } from "@/lib/api/http";
import { getStats } from "@/lib/api/stats";
import { getDb } from "@/lib/db";
import { puzzleDay } from "@/lib/time";

export async function GET() {
  await connection(); // "today" comes from the request time, never the build
  const stats = await getStats(getDb(), puzzleDay(new Date()));
  // The client polls; a short shared cache keeps the database load flat.
  return toResponse(
    { status: 200, body: stats },
    "public, s-maxage=15, stale-while-revalidate=15",
  );
}
