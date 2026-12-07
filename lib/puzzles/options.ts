import { OPTION_KEYS, type OptionKey } from "./candidate";
import type { Rng } from "./random";

/**
 * Places the correct label and two distractors at random positions A–C, so
 * the answer key is not predictable from the generator.
 */
export function shuffleOptions(
  rng: Rng,
  correct: string,
  distractors: [string, string],
): { options: { key: OptionKey; label: string }[]; answerKey: OptionKey } {
  const labels = rng.shuffle([correct, ...distractors]);
  const options = labels.map((label, index) => ({
    key: OPTION_KEYS[index]!,
    label,
  }));
  const answerKey = options.find((option) => option.label === correct)!.key;
  return { options, answerKey };
}

/** Options in a fixed order (when the order itself carries meaning, e.g. Left/Middle/Right). */
export function fixedOptions(
  labels: [string, string, string],
  correctIndex: number,
): { options: { key: OptionKey; label: string }[]; answerKey: OptionKey } {
  const options = labels.map((label, index) => ({
    key: OPTION_KEYS[index]!,
    label,
  }));
  const answer = options[correctIndex];
  if (!answer) throw new Error(`correct index out of range: ${correctIndex}`);
  return { options, answerKey: answer.key };
}
