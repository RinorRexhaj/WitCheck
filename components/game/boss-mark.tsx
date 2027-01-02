import { NAMES_ON_MAIN_SCREENS, type ModelTier } from "@/lib/game";

const TIER_BARS: Record<ModelTier, number> = {
  lightweight: 1,
  balanced: 2,
  flagship: 3,
};

/** Up to two letters from a model's name, e.g. "Opus 5.5" → "O5". */
export function monogram(name: string): string {
  const words = name
    .replace(/\[|\]/g, "")
    .replace(/\b(fake|boss)\b/gi, "")
    .split(/[\s\-_.]+/)
    .filter(Boolean);
  const letters = words.slice(0, 2).map((w) => w[0]!.toUpperCase());
  return letters.join("") || "?";
}

/** The mark's letters on the main screens: "AI" while they don't name it. */
export const mainScreenMark = (name: string, named = NAMES_ON_MAIN_SCREENS) =>
  named ? monogram(name) : "AI";

/**
 * A boss's face: an outlined tile with the model's monogram and one to three
 * bars for its tier (lightweight, balanced, flagship). Line-drawn like the
 * puzzles, no robot imagery (DESIGN.md). Decorative: the name is always
 * written next to it.
 */
export function BossMark({
  name,
  tier,
  size = "md",
  muted = false,
  letters = monogram(name),
}: {
  name: string;
  tier: ModelTier;
  size?: "sm" | "md" | "lg";
  /** Outlined silhouette for a boss you haven't met yet. */
  muted?: boolean;
  /** Letters in the tile, when not the model's monogram. */
  letters?: string;
}) {
  const box =
    size === "lg"
      ? "size-16 rounded-card border-b-[3px] text-h2"
      : size === "md"
        ? "size-12 rounded-card border-b-[3px] text-body"
        : "size-7 gap-0.5 rounded-small text-[11px] leading-none";
  return (
    <span
      aria-hidden
      className={`relative flex shrink-0 flex-col items-center justify-center gap-1 border bg-field font-mono font-bold ${box} ${muted ? "border-dashed border-dash text-muted" : "border-line text-ink"}`}
    >
      {muted ? "?" : letters}
      <span className="flex gap-0.5">
        {Array.from({ length: TIER_BARS[tier] }, (_, i) => (
          <span
            key={i}
            className={`h-[3px] rounded-full ${size === "sm" ? "w-1.5" : "w-2"} ${muted ? "bg-dash" : "bg-ink"}`}
          />
        ))}
      </span>
    </span>
  );
}
