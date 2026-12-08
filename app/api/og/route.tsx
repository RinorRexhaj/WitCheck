import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

import { toResponse } from "@/lib/api/http";
import { apiError, ogQuerySchema } from "@/lib/contracts/api";
import { getDb } from "@/lib/db";
import { TOKENS } from "@/lib/design/tokens";
import { loadSharedResult } from "@/lib/share-page";
import { msUntilReset, puzzleDay } from "@/lib/time";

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
      <div style={{ width: 70, fontSize: 32, fontWeight: 700 }}>{label}</div>
      {rounds.map((solved, index) => (
        <div
          key={index}
          style={{
            width: 76,
            height: 76,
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
    // Anyone can fetch the image, so on the share's day the boss side is
    // hidden (it would give today's par away).
    const now = new Date();
    const shared = await loadSharedResult(getDb(), parsed.data.share, {
      today: puzzleDay(now),
      viewerId: null,
    });
    if (!shared) return toResponse(apiError(404, "not_found"));
    const { card } = shared;
    const beat = card.par !== null && card.score > card.par;
    // Readable as a ~300 px chat preview: big score left, squares right,
    // the verdict as a ribbon, and the pitch at the bottom.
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
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <div style={{ fontSize: 40, fontWeight: 700 }}>
            {`WitCheck #${card.gameNumber} · Turing Trap`}
          </div>
          <div
            style={{
              display: "flex",
              padding: "8px 24px",
              borderRadius: 999,
              fontSize: 32,
              fontWeight: 700,
              background: card.par === null || beat ? T.accent : T.ink,
              color: T.bg,
            }}
          >
            {card.par === null
              ? "Can you beat it?"
              : beat
                ? "Beat the boss"
                : "The boss won"}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div
              style={{
                display: "flex",
                gap: 28,
                fontSize: 150,
                fontWeight: 700,
              }}
            >
              <span style={{ color: T.accent }}>{String(card.score)}</span>
              <span>–</span>
              <span>{card.par === null ? "?" : String(card.par)}</span>
            </div>
            <div style={{ fontSize: 30, color: T.muted }}>
              {`Me vs ${card.bossName}`}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Squares label="Me" rounds={card.meRounds} fill={T.accent} />
            <Squares
              label="AI"
              rounds={card.aiRounds ?? card.meRounds.map(() => false)}
              fill={T.ink}
            />
          </div>
        </div>
        <div style={{ fontSize: 32, color: T.muted }}>
          Can you outwit today&apos;s AI? · filled = solved
        </div>
      </div>,
      {
        ...SIZE,
        headers: {
          // A finished day's card never changes; today's only until the
          // daily reset, when the boss side becomes visible.
          "Cache-Control":
            card.par === null
              ? `public, max-age=300, s-maxage=${Math.max(60, Math.floor(msUntilReset(now) / 1000))}`
              : "public, max-age=3600, s-maxage=86400, immutable",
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
