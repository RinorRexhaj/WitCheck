/**
 * Colour tokens from docs/DESIGN.md. `app/globals.css` defines the same values
 * as CSS variables; a test keeps the two in sync and checks WCAG contrast.
 * `line` and `faint` only decorate: anything you press or type in uses
 * `control`, which keeps 3:1 against every surface.
 */
export const TOKEN_NAMES = [
  "bg",
  "sunken",
  "surface",
  "raised",
  "field",
  "chip",
  "ink",
  "muted",
  "line",
  "faint",
  "control",
  "dash",
  "accent",
  "accent-soft",
  "accent-soft-fg",
  "btn",
  "btn-fg",
  "btn-lip",
  "danger",
] as const;

export type TokenName = (typeof TOKEN_NAMES)[number];
export type Theme = "light" | "dark";

export const TOKENS: Record<Theme, Record<TokenName, string>> = {
  light: {
    bg: "#fcf8f9",
    sunken: "#f6f3f4",
    surface: "#f0edef",
    raised: "#eae7ea",
    field: "#ffffff",
    chip: "#e4e2e6",
    ink: "#323235",
    muted: "#5f5f61",
    line: "#c5c6d0",
    faint: "#c5c6d0",
    control: "#7b7a7d",
    dash: "#7b7a7d",
    accent: "#1d4ed8",
    "accent-soft": "#dbeafe",
    "accent-soft-fg": "#1e3a8a",
    btn: "#1d4ed8",
    "btn-fg": "#ffffff",
    "btn-lip": "#1e3a8a",
    danger: "#ba1a1a",
  },
  dark: {
    bg: "#0e0e0f",
    sunken: "#131314",
    surface: "#19191b",
    raised: "#1f1f21",
    field: "#000000",
    chip: "#252528",
    ink: "#e7e4e8",
    muted: "#acaaad",
    line: "#313031",
    faint: "#313031",
    control: "#767578",
    dash: "#767578",
    accent: "#93c5fd",
    "accent-soft": "#1e40af",
    "accent-soft-fg": "#eff6ff",
    btn: "#93c5fd",
    "btn-fg": "#172554",
    "btn-lip": "#1e40af",
    danger: "#ffb4ab",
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
