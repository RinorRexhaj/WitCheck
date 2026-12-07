/**
 * The M1 pilot report: per round type, how humans did in playtests versus
 * how each tested model did in manual chats, and whether the round type
 * clears the keep rule (humans ≥ ~20 points ahead of the weekend flagships,
 * EVAL_PIPELINE "Pilot"). Pure functions; the CLI loads the rows.
 */
import { ROUND_LABELS, type ModelTier, type RoundType } from "@/lib/game";

export type HumanRow = { roundType: RoundType; isCorrect: boolean; ms: number };
export type BotRow = {
  roundType: RoundType;
  slug: string;
  modelLabel: string;
  tier: ModelTier;
  parseStatus: "parsed" | "unparseable" | "refused";
  isCorrect: boolean | null;
  parsedAnswer: string | null;
};

export const KEEP_GAP = 20;
export const MIN_HUMAN_ANSWERS = 30;
export const MIN_BOT_RUNS = 15;

/** Wilson score interval (95%) for a proportion, as fractions. */
export function wilson(
  successes: number,
  n: number,
  z = 1.96,
): [number, number] | null {
  if (n === 0) return null;
  const p = successes / n;
  const denominator = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / denominator;
  const margin =
    (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denominator;
  return [Math.max(0, centre - margin), Math.min(1, centre + margin)];
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]!
    : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export type Rate = {
  correct: number;
  graded: number;
  unparseable: number;
  refused: number;
};

export type CategorySummary = {
  roundType: RoundType;
  humans: {
    answers: number;
    correct: number;
    interval: [number, number] | null;
    medianMs: number | null;
  };
  models: { label: string; tier: ModelTier; rate: Rate }[];
  flagship: Rate;
  gapPoints: number | null;
  verdict: "keep" | "borderline" | "drop" | "not enough data";
};

function rate(rows: BotRow[]): Rate {
  return {
    correct: rows.filter((r) => r.isCorrect === true).length,
    graded: rows.filter((r) => r.parseStatus === "parsed").length,
    unparseable: rows.filter((r) => r.parseStatus === "unparseable").length,
    refused: rows.filter((r) => r.parseStatus === "refused").length,
  };
}

const pct = (correct: number, n: number) =>
  n === 0 ? null : (100 * correct) / n;

export function summarize(
  humans: HumanRow[],
  bots: BotRow[],
  roundTypes: RoundType[],
): CategorySummary[] {
  return roundTypes.map((roundType) => {
    const h = humans.filter((r) => r.roundType === roundType);
    const b = bots.filter((r) => r.roundType === roundType);
    const labels = [...new Set(b.map((r) => r.modelLabel))].sort();
    const models = labels.map((label) => {
      const rows = b.filter((r) => r.modelLabel === label);
      return { label, tier: rows[0]!.tier, rate: rate(rows) };
    });
    const flagship = rate(b.filter((r) => r.tier === "flagship"));
    const humanCorrect = h.filter((r) => r.isCorrect).length;
    const humanPct = pct(humanCorrect, h.length);
    const flagshipPct = pct(flagship.correct, flagship.graded);
    const gapPoints =
      humanPct === null || flagshipPct === null ? null : humanPct - flagshipPct;

    let verdict: CategorySummary["verdict"];
    if (
      gapPoints === null ||
      h.length < MIN_HUMAN_ANSWERS ||
      flagship.graded < MIN_BOT_RUNS
    ) {
      verdict = "not enough data";
    } else if (gapPoints >= KEEP_GAP) {
      verdict = "keep";
    } else if (gapPoints >= KEEP_GAP / 2) {
      verdict = "borderline";
    } else {
      verdict = "drop";
    }
    return {
      roundType,
      humans: {
        answers: h.length,
        correct: humanCorrect,
        interval: wilson(humanCorrect, h.length),
        medianMs: median(h.map((r) => r.ms)),
      },
      models,
      flagship,
      gapPoints,
      verdict,
    };
  });
}

/** Puzzles where flagship models are mostly wrong: starting points for predict-the-bot. */
export function predictTheBotCandidates(
  bots: BotRow[],
): { slug: string; runs: number; wrong: number; modal: string }[] {
  const bySlug = new Map<string, BotRow[]>();
  for (const row of bots.filter(
    (r) => r.tier === "flagship" && r.parseStatus === "parsed",
  )) {
    bySlug.set(row.slug, [...(bySlug.get(row.slug) ?? []), row]);
  }
  const result: { slug: string; runs: number; wrong: number; modal: string }[] =
    [];
  for (const [slug, rows] of bySlug) {
    const wrong = rows.filter((r) => r.isCorrect === false);
    if (wrong.length * 2 <= rows.length) continue;
    const counts = new Map<string, number>();
    for (const r of wrong)
      counts.set(r.parsedAnswer!, (counts.get(r.parsedAnswer!) ?? 0) + 1);
    const top = Math.max(...counts.values());
    const modal = [...counts.entries()]
      .filter(([, c]) => c === top)
      .map(([a]) => a)
      .sort()[0]!;
    result.push({ slug, runs: rows.length, wrong: wrong.length, modal });
  }
  return result.sort(
    (a, b) =>
      b.wrong / b.runs - a.wrong / a.runs || a.slug.localeCompare(b.slug),
  );
}

const fmtPct = (correct: number, n: number) =>
  n === 0 ? "–" : `${Math.round((100 * correct) / n)}%`;
const fmtInterval = (i: [number, number] | null) =>
  i ? `${Math.round(i[0] * 100)}–${Math.round(i[1] * 100)}%` : "–";

const tableRow = (cells: string[]) => `| ${cells.join(" | ")} |`;

export function renderReport(
  summaries: CategorySummary[],
  candidates: ReturnType<typeof predictTheBotCandidates>,
  generatedOn: string,
  /** Playtest sessions left out with `pnpm pilot:exclude`. */
  excludedSessions = 0,
): string {
  const labels = [
    ...new Set(
      summaries.flatMap((s) => s.models.map((m) => `${m.label} (${m.tier})`)),
    ),
  ].sort();
  const header = [
    "Round type",
    "Humans",
    "95% CI",
    "Median time",
    ...labels,
    "Gap vs flagships",
    "Verdict",
  ];
  const lines = [
    "# M1 pilot report",
    "",
    `Generated by \`pnpm pilot:report\` on ${generatedOn}. Recommendations only: the round lineup is decided by a person and recorded in DECISIONS.md.`,
    "",
    ...(excludedSessions
      ? [
          `${excludedSessions} playtest session${excludedSessions === 1 ? " was" : "s were"} excluded (\`pnpm pilot:exclude\`) and ${excludedSessions === 1 ? "is" : "are"} not counted.`,
          "",
        ]
      : []),
    "## By round type",
    "",
    tableRow(header),
    tableRow(header.map(() => "---")),
  ];
  for (const s of summaries) {
    const modelCells = labels.map((label) => {
      const m = s.models.find((x) => `${x.label} (${x.tier})` === label);
      if (!m) return "–";
      const extra = [
        m.rate.unparseable ? `${m.rate.unparseable} unparseable` : "",
        m.rate.refused ? `${m.rate.refused} refused` : "",
      ]
        .filter(Boolean)
        .join(", ");
      return `${fmtPct(m.rate.correct, m.rate.graded)} of ${m.rate.graded}${extra ? ` (${extra})` : ""}`;
    });
    const time =
      s.humans.medianMs === null
        ? "–"
        : `${(s.humans.medianMs / 1000).toFixed(1)} s`;
    const gap =
      s.gapPoints === null
        ? "–"
        : `${s.gapPoints >= 0 ? "+" : ""}${Math.round(s.gapPoints)} pts`;
    lines.push(
      tableRow([
        ROUND_LABELS[s.roundType],
        `${fmtPct(s.humans.correct, s.humans.answers)} of ${s.humans.answers}`,
        fmtInterval(s.humans.interval),
        time,
        ...modelCells,
        gap,
        s.verdict,
      ]),
    );
  }
  lines.push(
    "",
    "## How to read this",
    "",
    `- **Humans**: share of playtest answers that were right (unlisted \`/pilot\` sessions), with a 95% Wilson interval.`,
    "- **Models**: share of graded chat replies that were right. Unparseable replies and refusals are listed separately and never counted as wrong.",
    `- **Gap vs flagships**: human pass rate minus the pooled flagship pass rate, in percentage points. Keep at ≥ ${KEEP_GAP} points; borderline at ${KEEP_GAP / 2}–${KEEP_GAP}; "not enough data" below ${MIN_HUMAN_ANSWERS} human answers or ${MIN_BOT_RUNS} graded flagship replies.`,
    "- Bot results come from manual testing in chat apps (DECISIONS.md, 2026-12-07): apps add their own system prompts and may change model versions, so treat them as a signal, not a benchmark.",
    "",
    "## Predict-the-bot candidates",
    "",
  );
  if (candidates.length === 0) {
    lines.push("No puzzle where flagship models were mostly wrong yet.");
  } else {
    lines.push(
      "Puzzles where flagship models were mostly wrong, with their most common wrong answer:",
      "",
    );
    lines.push(
      "| Puzzle | Wrong / graded | Most common wrong answer |",
      "|---|---|---|",
    );
    for (const c of candidates)
      lines.push(`| ${c.slug} | ${c.wrong} / ${c.runs} | ${c.modal} |`);
  }
  return `${lines.join("\n")}\n`;
}
