/**
 * Counts a share in the background (DECISIONS.md, 2026-12-11). Never awaited:
 * the share sheet or copy answers straight away, `keepalive` lets the request
 * finish even if the page closes, and a failure is ignored.
 */
export const SHARE_KINDS = ["native", "copy_text", "copy_link"] as const;
export type ShareKind = (typeof SHARE_KINDS)[number];

export function reportShare(kind: ShareKind): void {
  try {
    void fetch("/api/share-event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // No fetch (very old browser): nothing to count.
  }
}
