import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

import { toResponse } from "@/lib/api/http";
import { apiError, ogQuerySchema } from "@/lib/contracts/api";

/**
 * Share image placeholder. Takes the day only: a player's cookie ID must
 * never appear in a share URL (it works like a password), so per-player
 * cards in M3 need a separate share ID.
 */
export async function GET(request: NextRequest) {
  const parsed = ogQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsed.success) return toResponse(apiError(400, "invalid_request"));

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
        background: "#f4f4f2",
        color: "#1a1a1a",
        fontSize: 48,
      }}
    >
      <div style={{ fontSize: 64, fontWeight: 700 }}>
        WitCheck · Turing Trap
      </div>
      <div>{parsed.data.day}</div>
      <div style={{ color: "#5e5e5e" }}>[PLACEHOLDER] Share card</div>
    </div>,
    { width: 1200, height: 630 },
  );
}
