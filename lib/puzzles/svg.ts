/**
 * Small helpers for generated puzzle SVGs. Drawings use `currentColor`, so
 * they follow the page theme for players and render black on white (resvg)
 * for models.
 */
export const SVG_FONT = "Space Grotesk, Arial, sans-serif";

export function escapeXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Rounds coordinates so generated SVG text stays short and stable. */
export function n(value: number): string {
  return String(Math.round(value * 10) / 10);
}

/** An SVG document; `minX`/`minY` crop the drawing to its content. */
export function svgDocument(
  width: number,
  height: number,
  title: string,
  body: string,
  minX = 0,
  minY = 0,
): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(minX)} ${n(minY)} ${n(width)} ${n(height)}" ` +
    `width="${n(width)}" height="${n(height)}" font-family="${SVG_FONT}" ` +
    `fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">` +
    `<title>${escapeXml(title)}</title>${body}</svg>`
  );
}

export function label(
  x: number,
  y: number,
  text: string,
  size = 16,
  weight = 700,
): string {
  return (
    `<text x="${n(x)}" y="${n(y)}" font-size="${size}" font-weight="${weight}" ` +
    `text-anchor="middle" dominant-baseline="central" fill="currentColor" stroke="none">` +
    `${escapeXml(text)}</text>`
  );
}

/**
 * A curved arrow around (cx, cy) at radius r, turning clockwise or
 * counter-clockwise on screen. The arc spans 90° centred on `facing`
 * (radians, screen coordinates), so it can be drawn on a free side.
 */
export function rotationArrow(
  cx: number,
  cy: number,
  r: number,
  clockwise: boolean,
  facing = -Math.PI / 2,
): string {
  const start = facing - Math.PI / 4;
  const end = facing + Math.PI / 4;
  const [a0, a1] = clockwise ? [start, end] : [end, start];
  const x0 = cx + r * Math.cos(a0);
  const y0 = cy + r * Math.sin(a0);
  const x1 = cx + r * Math.cos(a1);
  const y1 = cy + r * Math.sin(a1);
  const sweep = clockwise ? 1 : 0;
  // Arrowhead: two short strokes at the end, around the tangent direction.
  const tangent = a1 + (clockwise ? Math.PI / 2 : -Math.PI / 2);
  const head = (offset: number) => {
    const angle = tangent + Math.PI + offset;
    return `${n(x1 + 9 * Math.cos(angle))},${n(y1 + 9 * Math.sin(angle))}`;
  };
  return (
    `<path d="M${n(x0)},${n(y0)} A${n(r)},${n(r)} 0 0 ${sweep} ${n(x1)},${n(y1)}" stroke-width="3"/>` +
    `<polyline points="${head(0.5)} ${n(x1)},${n(y1)} ${head(-0.5)}" stroke-width="3"/>`
  );
}
