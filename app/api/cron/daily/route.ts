import { connection, type NextRequest } from "next/server";

import { cronAuthorized, runDailyJobs } from "@/lib/cron";
import { getDb } from "@/lib/db";

/**
 * The daily jobs, called once a day by .github/workflows/daily.yml with
 * `Authorization: Bearer $CRON_SECRET`. Without the right secret (or with
 * none configured) it is a 404. Answers 500 when tomorrow isn't ready, so the
 * scheduled run fails and GitHub emails the owner.
 */
export async function GET(request: NextRequest) {
  await connection(); // "today" comes from the request time, never the build
  if (
    !cronAuthorized(
      request.headers.get("authorization"),
      process.env.CRON_SECRET,
    )
  )
    return new Response("Not found", { status: 404 });

  const report = await runDailyJobs(getDb());
  return Response.json(
    {
      ...report,
      summary: report.ok
        ? `Tomorrow (${report.tomorrow.day}) is ready as #${report.tomorrow.gameNumber}.`
        : `Tomorrow (${report.tomorrow.day}) has no published day with a par: schedule and publish it before 00:00 UTC.`,
    },
    {
      status: report.ok ? 200 : 500,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
