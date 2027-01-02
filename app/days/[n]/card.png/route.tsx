import { ImageResponse } from "next/og";
import { connection } from "next/server";

import { cachedArchivedDay } from "@/lib/archive-cache";
import { BRAND_ACCENT, MARK_POINTS } from "@/lib/brand";
import { TOKENS } from "@/lib/design/tokens";
import { formatDbDay, puzzleDay } from "@/lib/time";

const T = TOKENS.light;

/**
 * `/days/<n>/card.png`: the link-preview image for a finished day (the
 * archive). 404 until the day is over. The `.png` suffix keeps proxy.ts from
 * minting a player cookie for unfurlers.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/days/[n]/card.png">,
) {
  const { n } = await params;
  if (!/^\d{1,6}$/.test(n)) return new Response("Not found", { status: 404 });
  await connection();
  const day = await cachedArchivedDay(Number(n), puzzleDay(new Date()));
  if (!day) return new Response("Not found", { status: 404 });

  const solved = day.rounds.map((r) => r.bot.solved);
  const verdict =
    day.humans === null
      ? "Too few games to call"
      : day.humans.beat > day.humans.lost
        ? "Humans won the day"
        : "The AI won the day";
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 64,
        background: T.bg,
        color: T.ink,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <svg width="64" height="64" viewBox="0 0 64 64">
          <rect width="64" height="64" rx="14" fill={BRAND_ACCENT} />
          <polyline
            points={MARK_POINTS}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <div style={{ fontSize: 40 }}>
          {`WitCheck · Turing Trap #${day.gameNumber} · ${formatDbDay(day.day)}`}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ fontSize: 64, fontWeight: 700 }}>
          {`Humans vs ${day.boss.displayName}`}
        </div>
        <div style={{ fontSize: 40, color: T.muted }}>
          {`AI par ${day.par} of 6 · ${verdict}`}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 70, fontSize: 32, fontWeight: 700 }}>AI</div>
          {solved.map((s, i) => (
            <div
              key={i}
              style={{
                width: 76,
                height: 76,
                borderRadius: 12,
                background: s ? T.ink : "transparent",
                border: `4px solid ${s ? T.ink : T.control}`,
              }}
            />
          ))}
        </div>
      </div>
      <div style={{ fontSize: 32, color: T.muted }}>
        {"See every puzzle and the AI's answers · filled = solved"}
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      headers: {
        // A finished day never changes.
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
      },
    },
  );
}
