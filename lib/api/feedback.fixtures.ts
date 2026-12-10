/** A /feedback form, for tests. */
export function feedbackForm(
  overrides: Record<string, string | null> = {},
): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    kind: "bug",
    message: "The Next round button did nothing on my phone.",
    page: "/play",
    day: "",
    round: "",
    ...overrides,
  }))
    if (value !== null) form.set(key, value);
  return form;
}
