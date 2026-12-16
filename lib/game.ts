/**
 * Game constants shared by the database schema, the server and the UI.
 * Dependency-free so client components can import it.
 */
export const ROUNDS_PER_DAY = 5;

/**
 * Public tallies (scores, shares, player counts) stay hidden below this many
 * finished games or players, so one or two results never read as a trend
 * (DESIGN.md content rules).
 */
export const MIN_PUBLIC_COUNT = 5;

export const ROUND_TYPES = [
  "physics",
  "altered_classic",
  "shell_game",
  "grid_rule",
  "predict_bot",
  "visual",
] as const;
export type RoundType = (typeof ROUND_TYPES)[number];

export const ROUND_LABELS: Record<RoundType, string> = {
  physics: "Intuitive physics",
  altered_classic: "Altered classic",
  shell_game: "Shell game",
  grid_rule: "Grid rule",
  predict_bot: "Predict the bot",
  visual: "Visual puzzle",
};

/** What a player says their suggested puzzle is (`/suggest`). */
export const SUGGESTION_KINDS = [
  "physics",
  "altered_classic",
  "spatial",
  "counting",
  "other",
] as const;
export type SuggestionKind = (typeof SUGGESTION_KINDS)[number];
export const SUGGESTION_KIND_LABELS: Record<SuggestionKind, string> = {
  physics: "Physics: how things move, balance or flow",
  altered_classic: "A famous puzzle with a twist",
  spatial: "Shapes, folding or turning",
  counting: "Counting or spotting in a picture",
  other: "Something else",
};

/** What a player's feedback is about (`/feedback`). */
export const FEEDBACK_KINDS = ["bug", "puzzle", "idea", "other"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const FEEDBACK_KIND_LABELS: Record<FeedbackKind, string> = {
  bug: "Something's broken",
  puzzle: "A puzzle looks wrong",
  idea: "An idea or suggestion",
  other: "Something else",
};

/** Review states of a piece of feedback. */
export const FEEDBACK_STATUSES = ["new", "triaged", "done", "wontfix"] as const;

/** Review states of a player's suggestion. */
export const SUGGESTION_STATUSES = ["new", "accepted", "rejected"] as const;

export const MODEL_TIERS = ["lightweight", "balanced", "flagship"] as const;
export type ModelTier = (typeof MODEL_TIERS)[number];

export const TIER_LABELS: Record<ModelTier, string> = {
  lightweight: "Lightweight",
  balanced: "Balanced",
  flagship: "Flagship",
};

/**
 * While set, this model is every day's boss and the weekly ladder is paused
 * (DECISIONS.md, 2026-12-16). Set it to null to bring the ladder back. The
 * pipeline runs the same model (pipeline/src/pipeline/api_runs.py).
 */
export const SOLE_BOSS: {
  modelId: string;
  displayName: string;
  tier: ModelTier;
} | null = {
  modelId: "claude-haiku-5-5",
  displayName: "Haiku 5.5",
  tier: "lightweight",
};

/**
 * Whether the main screens and shared results name the model. With one boss
 * every day its name isn't news: they say "the AI boss", and "Which AI is
 * it?" opens the rest (DECISIONS.md, 2026-12-16). Names come back by
 * themselves with the ladder. The roster, rules and past days always name it.
 */
export const NAMES_ON_MAIN_SCREENS = SOLE_BOSS === null;

/** The boss in the middle of a sentence: "You beat the AI boss". */
export function bossLabel(
  displayName: string,
  named = NAMES_ON_MAIN_SCREENS,
): string {
  return named ? displayName : "the AI boss";
}

/** The boss at the start of a line: "The AI boss wins today". */
export function bossTitle(
  displayName: string,
  named = NAMES_ON_MAIN_SCREENS,
): string {
  return named ? displayName : "The AI boss";
}

/**
 * The boss on a shared result. Its strength stays visible when its name
 * doesn't, so beating a small model isn't oversold.
 */
export function shareBossLabel(
  boss: { displayName: string; tier: ModelTier },
  named = NAMES_ON_MAIN_SCREENS,
): string {
  return named
    ? boss.displayName
    : `the AI boss (${TIER_LABELS[boss.tier].toLowerCase()})`;
}

const MAKERS: Record<string, string> = {
  anthropic: "Anthropic",
  google: "Google",
  openai: "OpenAI",
};

/** A provider as stored ("anthropic") in the words players know. */
export function makerName(provider: string): string {
  return MAKERS[provider.toLowerCase()] ?? provider;
}

/** The weekly ladder from docs/PRODUCT.md. */
export const TIER_DAYS: Record<ModelTier, string> = {
  lightweight: "Mon–Tue",
  balanced: "Wed–Fri",
  flagship: "Sat & Sun",
};

/** "Lightweight · Mon–Tue", or only the tier while one boss plays every day. */
export function tierLine(tier: ModelTier): string {
  return SOLE_BOSS
    ? TIER_LABELS[tier]
    : `${TIER_LABELS[tier]} · ${TIER_DAYS[tier]}`;
}
