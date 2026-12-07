/**
 * The result file a tester fills in for one chat: front matter describing
 * how the model was run, then the model's reply pasted unedited. Parsed by
 * the pipeline (`python -m pipeline.manual_import`); the format is pinned by
 * pipeline/tests/fixtures/result_template.md.
 */
export const TIERS = ["lightweight", "balanced", "flagship"] as const;

export type ModelSpec = { label: string; tier: (typeof TIERS)[number] };

export function resultTemplate(
  puzzleId: string,
  model: ModelSpec,
  chat: number,
): string {
  return [
    "---",
    `puzzle: ${puzzleId}`,
    `model_label: ${model.label}`,
    `tier: ${model.tier}`,
    "app:              # chat app used, e.g. claude.ai, chatgpt.com, gemini.google.com",
    "model_shown:      # the model name exactly as the app shows it",
    "model_id:         # exact model ID if the app shows one; leave empty if not",
    "settings_shown:   # e.g. extended thinking on; leave empty if none",
    "memory: off",
    "refused: no       # yes if the model declined to answer",
    `chat: ${chat}`,
    "date:             # YYYY-MM-DD",
    "---",
    "",
  ].join("\n");
}
