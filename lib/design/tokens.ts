/**
 * Colour tokens from docs/DESIGN.md. `app/globals.css` defines the same values
 * as CSS variables; a test keeps the two in sync and checks WCAG contrast.
 * `dash` (dashed placeholder borders) comes from the wireframes.
 */
export const TOKEN_NAMES = [
  "bg",
  "surface",
  "ink",
  "muted",
  "line",
  "faint",
  "accent",
  "accent-soft",
  "btn",
  "btn-fg",
  "dash",
] as const;

export type TokenName = (typeof TOKEN_NAMES)[number];
export type Theme = "light" | "dark";

export const TOKENS: Record<Theme, Record<TokenName, string>> = {
  light: {
    bg: "#f4f4f2",
    surface: "#ffffff",
    ink: "#1a1a1a",
    muted: "#5e5e5e",
    line: "#1a1a1a",
    faint: "#d6d6d2",
    accent: "#2f5bd3",
    "accent-soft": "#e8eefb",
    btn: "#1a1a1a",
    "btn-fg": "#ffffff",
    dash: "#8a8a8a",
  },
  dark: {
    bg: "#121212",
    surface: "#1c1c1e",
    ink: "#ededea",
    muted: "#a3a3a0",
    line: "#d8d8d4",
    faint: "#3a3a3c",
    accent: "#86a6ff",
    "accent-soft": "#1e2a4a",
    btn: "#ededea",
    "btn-fg": "#121212",
    dash: "#6e6e6c",
  },
};

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG 2.x relative luminance of a `#rrggbb` colour. */
export function luminance(hex: string): number {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) throw new Error(`not a #rrggbb colour: ${hex}`);
  const [r, g, b] = match
    .slice(1)
    .map((part) => channel(parseInt(part, 16))) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x contrast ratio between two `#rrggbb` colours (1–21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}
