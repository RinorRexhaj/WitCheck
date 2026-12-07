import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

import { toResponse } from "@/lib/api/http";
import { apiError, ogQuerySchema } from "@/lib/contracts/api";
import { getDb } from "@/lib/db";
import { TOKENS } from "@/lib/design/tokens";
import { loadSharedResult } from "@/lib/share-page";

const T = TOKENS.light;
const SIZE = { width: 1200, height: 630 };

function Squares({
  label,
  rounds,
  fill,
}: {
  label: string;
  rounds: boolean[];
  fill: string;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <div style={{ width: 90, fontSize: 36, fontWeight: 700 }}>{label}</div>
      {rounds.map((solved, index) => (
        <div
          key={index}
          style={{
            width: 120,
            height: 64,
            borderRadius: 12,
            background: solved ? fill : "transparent",
            border: solved ? `4px solid ${fill}` : `4px solid ${T.line}`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * Share images. `?share=<id>` draws one player's spoiler-free card (scores
 * and solved/missed squares, never answers); `?day=` a day-level card. The
 * player's cookie ID never appears in a URL: shares have their own random ID.
 */
export async function GET(request: NextRequest) {
  const parsed = ogQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsed.success) return toResponse(apiError(400, "invalid_request"));

  if ("share" in parsed.data) {
    const shared = await loadSharedResult(getDb(), parsed.data.share);
    if (!shared) return toResponse(apiError(404, "not_found"));
    const { card } = shared;
    return new ImageResponse(
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 36,
          padding: 80,
          background: T.bg,
          color: T.ink,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <div style={{ fontSize: 44, fontWeight: 700 }}>
            {`WitCheck #${card.gameNumber} · Turing Trap`}
          </div>
          <div style={{ fontSize: 32, color: T.muted }}>
            {`vs ${card.bossName}`}
          </div>
        </div>
        {/* Flex children: leading spaces collapse, so use a gap. */}
        <div
          style={{ display: "flex", gap: 28, fontSize: 110, fontWeight: 700 }}
        >
          <span>Me</span>
          <span style={{ color: T.accent }}>{String(card.score)}</span>
          <span>–</span>
          <span>{`AI ${card.par}`}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Squares label="Me" rounds={card.meRounds} fill={T.accent} />
          <Squares label="AI" rounds={card.aiRounds} fill={T.ink} />
        </div>
        <div style={{ fontSize: 28, color: T.muted }}>
          Filled = solved · outlined = missed · no answers shown
        </div>
      </div>,
      {
        ...SIZE,
        headers: {
          // A recorded result never changes.
          "Cache-Control": "public, max-age=3600, s-maxage=86400, immutable",
        },
      },
    );
  }

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 24,
        padding: 80,
        background: T.bg,
        color: T.ink,
        fontSize: 48,
      }}
    >
      <div style={{ fontSize: 64, fontWeight: 700 }}>
        WitCheck · Turing Trap
      </div>
      <div>{parsed.data.day}</div>
      <div style={{ color: T.muted }}>Can you outwit today&apos;s AI?</div>
    </div>,
    SIZE,
  );
}
