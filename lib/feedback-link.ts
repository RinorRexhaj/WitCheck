/** The /feedback link for reporting a problem with one answered round. */
export function puzzleReportHref(
  day: string,
  round: number,
  from: string,
): string {
  const params = new URLSearchParams({
    kind: "puzzle",
    day,
    round: String(round),
    from,
  });
  return `/feedback?${params.toString()}`;
}
