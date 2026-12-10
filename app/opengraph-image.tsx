import { ImageResponse } from "next/og";

import { BRAND_ACCENT, MARK_POINTS } from "@/lib/brand";
import { TOKENS } from "@/lib/design/tokens";

/**
 * The default link-preview image for every page without its own (shared
 * results at /s/… draw theirs at /api/og). Built once at build time.
 */
export const alt = "WitCheck: can you outwit today's AI?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const T = TOKENS.light;

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 40,
        padding: 96,
        background: T.bg,
        color: T.ink,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
        <svg width="140" height="140" viewBox="0 0 64 64">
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
        <div style={{ fontSize: 104, fontWeight: 700, letterSpacing: -2 }}>
          WitCheck
        </div>
      </div>
      <div style={{ fontSize: 56, fontWeight: 700 }}>
        Can you outwit today&apos;s AI?
      </div>
      <div style={{ fontSize: 34, color: T.muted }}>
        Turing Trap · 5 puzzles, about 2 minutes, against a real AI model.
      </div>
    </div>,
    size,
  );
}
