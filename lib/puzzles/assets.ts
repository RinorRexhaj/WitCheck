/**
 * Puzzle assets, validated per round type against a strict allowlist.
 *
 * Assets reach the browser before the player submits, so they may describe
 * what the player sees and nothing else: never the answer, a grade or bot
 * data (CLAUDE.md rule 1). Every object is strict, so an unexpected field
 * fails validation instead of leaking.
 */
import { z } from "zod";

import type { RoundType } from "@/lib/game";

import { sanitizeSvg } from "./svg-sanitize";

/** A colour index into the grid palette (0 = empty). */
const cell = z.number().int().min(0).max(9);
const grid = z
  .array(z.array(cell).min(1).max(12))
  .min(1)
  .max(12)
  .refine(
    (rows) => rows.every((row) => row.length === rows[0]!.length),
    "grid rows must have equal length",
  );

/** A generated SVG diagram (physics). The text alternative is required for accessibility. */
export const svgAssetSchema = z.strictObject({
  kind: z.literal("svg"),
  // Rendered inline in the page, so no scripts, event handlers or embedded
  // HTML: a cheap first check, then the allowlist rebuild below.
  svg: z
    .string()
    .startsWith("<svg")
    .max(200_000)
    .refine(
      (svg) =>
        !/<script|<foreignobject|\son[a-z]+\s*=|javascript:|<iframe|<object|<embed/i.test(
          svg,
        ),
      "svg must not contain scripts, event handlers or embedded content",
    )
    // Rendered inline, so always rebuilt from the allowlist (svg-sanitize.ts):
    // the page gets the rebuilt markup, never the stored string.
    .transform((svg, ctx) => {
      try {
        return sanitizeSvg(svg);
      } catch (error) {
        ctx.addIssue({ code: "custom", message: (error as Error).message });
        return z.NEVER;
      }
    }),
  alt: z.string().min(1).max(500),
  /** Drawn on a white card in both themes: the picture uses white areas. */
  paper: z.literal(true).optional(),
});

/**
 * A shell game. The player watches the coin start under `start`, then the
 * swaps; the final position follows from what is shown, as it must.
 */
export const shellAssetSchema = z.strictObject({
  kind: z.literal("shell"),
  cups: z.literal(3),
  start: z.number().int().min(0).max(2),
  swaps: z
    .array(
      z.tuple([z.number().int().min(0).max(2), z.number().int().min(0).max(2)]),
    )
    .min(1)
    .max(16),
  /** Optionally, the whole tray is turned half a turn at the end, mirroring the row. */
  trayRotation: z.enum(["none", "half-turn"]),
});

/** Grid rule: worked examples, a test input, and one candidate output grid per option. */
export const gridAssetSchema = z.strictObject({
  kind: z.literal("grids"),
  examples: z
    .array(z.strictObject({ input: grid, output: grid }))
    .min(2)
    .max(3),
  test: grid,
  optionGrids: z.record(z.string().regex(/^[A-C]$/), grid),
});

/**
 * A finished picture (visual rounds): a PNG drawn once, when the puzzle is
 * imported. Never the SVG: its markup would let a script read the answer
 * (which line is turned, what is drawn on top, how many there are). It travels
 * inside the page, so there is no address at which to fetch another day's.
 */
export const imageAssetSchema = z.strictObject({
  kind: z.literal("image"),
  /** Base64, without the `data:` prefix. */
  png: z
    .string()
    .startsWith("iVBORw0KGgo", "must be a PNG")
    .max(400_000)
    .regex(/^[A-Za-z0-9+/]+={0,2}$/, "must be base64"),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  alt: z.string().min(1).max(500),
});

/** Text-only rounds. */
export const noAssetSchema = z.strictObject({ kind: z.literal("none") });

/** What the database holds and players may receive. */
export const ASSET_SCHEMAS = {
  physics: svgAssetSchema,
  shell_game: shellAssetSchema,
  grid_rule: gridAssetSchema,
  altered_classic: noAssetSchema,
  visual: imageAssetSchema,
  predict_bot: z.union([noAssetSchema, svgAssetSchema]),
} satisfies Record<RoundType, z.ZodType>;

/**
 * What a candidate file holds. The same, except that visual puzzles are kept
 * as drawings; `importCandidates` turns them into pictures.
 */
export const CANDIDATE_ASSET_SCHEMAS = {
  ...ASSET_SCHEMAS,
  visual: svgAssetSchema,
} satisfies Record<RoundType, z.ZodType>;

export type SvgAsset = z.infer<typeof svgAssetSchema>;
export type ImageAsset = z.infer<typeof imageAssetSchema>;
export type ShellAsset = z.infer<typeof shellAssetSchema>;
export type GridAsset = z.infer<typeof gridAssetSchema>;
export type NoAsset = z.infer<typeof noAssetSchema>;
export type PuzzleAsset =
  SvgAsset | ImageAsset | ShellAsset | GridAsset | NoAsset;

export function parseAssets(
  roundType: RoundType,
  assets: unknown,
): PuzzleAsset {
  return ASSET_SCHEMAS[roundType].parse(assets);
}
