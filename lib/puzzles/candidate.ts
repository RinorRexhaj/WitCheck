/**
 * A puzzle candidate: the reviewable file format in `puzzles/candidates/`,
 * imported into the database by `pnpm puzzles:import`.
 */
import { z } from "zod";

import { ROUND_TYPES } from "@/lib/game";

import { CANDIDATE_ASSET_SCHEMAS } from "./assets";

export const OPTION_KEYS = ["A", "B", "C"] as const;
export type OptionKey = (typeof OPTION_KEYS)[number];

export const REVIEW_STATUSES = ["pending", "approved", "rejected"] as const;

export const candidateSchema = z
  .strictObject({
    /** Stable, human-readable ID, e.g. `physics-gears-row-0007`. */
    id: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(80),
    roundType: z.enum(ROUND_TYPES),
    prompt: z.string().min(1).max(1_000),
    options: z
      .array(
        z.strictObject({
          key: z.enum(OPTION_KEYS),
          label: z.string().min(1).max(200),
        }),
      )
      .length(3),
    answerKey: z.enum(OPTION_KEYS),
    /** Why the answer is correct, as a rule anyone can check (CLAUDE.md rule 8). Server-only. */
    answerRule: z.string().min(1).max(2_000),
    assets: z.unknown(),
    generator: z
      .strictObject({
        name: z.string().min(1),
        version: z.number().int().min(1),
        seed: z.number().int().min(0),
        params: z.record(z.string(), z.unknown()),
      })
      .nullable(),
    /** Inspiration or source, with its licence (PUZZLES.md rule 5). */
    sourceNote: z.string().min(1).max(500),
    /**
     * For a puzzle from a player's suggestion: the credit shown after the
     * round is answered ("Puzzle idea by …"), and the suggestion's ID, which
     * the importer uses to find its author (their game that day doesn't
     * count publicly).
     */
    credit: z.string().min(1).max(40).optional(),
    submissionId: z.uuid().optional(),
    review: z.enum(REVIEW_STATUSES),
  })
  .superRefine((candidate, ctx) => {
    if (
      (candidate.credit === undefined) !==
      (candidate.submissionId === undefined)
    )
      ctx.addIssue({
        code: "custom",
        path: ["credit"],
        message: "credit and submissionId go together",
      });
    const keys = candidate.options.map((option) => option.key);
    if (new Set(keys).size !== keys.length || keys.join("") !== "ABC") {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "options must be A, B, C in order",
      });
    }
    const labels = candidate.options.map((option) =>
      option.label.trim().toLowerCase(),
    );
    if (new Set(labels).size !== labels.length) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "option labels must differ",
      });
    }
    const assets = CANDIDATE_ASSET_SCHEMAS[candidate.roundType].safeParse(
      candidate.assets,
    );
    if (!assets.success) {
      ctx.addIssue({
        code: "custom",
        path: ["assets"],
        message: assets.error.message,
      });
    }
  });

export type PuzzleCandidate = Omit<
  z.infer<typeof candidateSchema>,
  "assets"
> & {
  assets: z.infer<
    (typeof CANDIDATE_ASSET_SCHEMAS)[keyof typeof CANDIDATE_ASSET_SCHEMAS]
  >;
};

export function parseCandidate(value: unknown): PuzzleCandidate {
  return candidateSchema.parse(value) as PuzzleCandidate;
}

/** Field names that must never appear inside assets, at any depth. */
const FORBIDDEN_ASSET_KEYS =
  /^(answer|answerKey|answer_key|correct|isCorrect|is_correct|solution|finalPosition|final)$/i;

/**
 * Checks that the answer cannot be read from the assets: no answer-like keys,
 * and the answer's label text does not appear in an SVG's alt text or
 * markup (diagrams may show the question, never the result).
 */
export function assetLeaks(candidate: PuzzleCandidate): string[] {
  const problems: string[] = [];
  const visit = (value: unknown, path: string) => {
    if (Array.isArray(value))
      value.forEach((item, index) => visit(item, `${path}[${index}]`));
    else if (value && typeof value === "object") {
      for (const [key, inner] of Object.entries(value)) {
        if (FORBIDDEN_ASSET_KEYS.test(key))
          problems.push(`answer-like key ${path}.${key}`);
        visit(inner, `${path}.${key}`);
      }
    }
  };
  visit(candidate.assets, "assets");

  const answerLabel = candidate.options.find(
    (o) => o.key === candidate.answerKey,
  )?.label;
  const distinctive =
    answerLabel &&
    candidate.options.every(
      (o) =>
        o.key === candidate.answerKey ||
        !o.label.toLowerCase().includes(answerLabel.toLowerCase()),
    );
  if (distinctive && candidate.assets.kind === "svg") {
    const haystack =
      `${candidate.assets.svg}\n${candidate.assets.alt}`.toLowerCase();
    if (haystack.includes(answerLabel.toLowerCase())) {
      problems.push(`the answer text "${answerLabel}" appears in the diagram`);
    }
  }
  return problems;
}
