/**
 * The WitCheck mark: a W drawn as two check marks, white on the accent blue
 * (DESIGN.md, Brand). One source for the favicons (app/icon.svg and
 * app/favicon.ico), the Apple touch icon (app/apple-icon.png,
 * `pnpm brand:icons`) and the header.
 */
export const BRAND_ACCENT = "#1D4ED8";

/** The W's points on a 64-unit tile. */
export const MARK_POINTS = "12,24 21.5,45 32,28 42.5,45 53,16";

/**
 * The mark as a standalone SVG document. `rounded` gives the tile its
 * corners (favicon); iOS rounds home-screen icons itself, so the Apple icon
 * is a full square.
 */
export function markSvg({ rounded }: { rounded: boolean }): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">` +
    `<rect width="64" height="64"${rounded ? ' rx="14"' : ""} fill="${BRAND_ACCENT}"/>` +
    `<polyline points="${MARK_POINTS}" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</svg>\n`
  );
}
