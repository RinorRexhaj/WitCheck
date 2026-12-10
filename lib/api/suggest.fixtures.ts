/** A complete, valid `/suggest` form, for tests. */
export const VALID_SUGGESTION: Record<string, string> = {
  kind: "altered_classic",
  prompt:
    "A farmer must cross a river with a wolf, a goat and a cabbage. The boat holds the farmer and all three. How many crossings does he need?",
  optionA: "1",
  optionB: "7",
  optionC: "3",
  answer: "A",
  explanation: "The boat fits everything, so one trip does it.",
  source: "My own twist on the classic river crossing.",
  credit: "Sam",
  rights: "yes",
};

export function suggestionForm(
  overrides: Record<string, string | null> = {},
): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    ...VALID_SUGGESTION,
    ...overrides,
  }))
    if (value !== null) form.set(key, value);
  return form;
}
