/** Query parameters kept in analytics: the channel a visit came from. */
export const KEPT_PARAMS = ["utm_source"];

/**
 * A page URL for analytics: the path, plus only `utm_source` (which link a
 * visit came from, a value we set ourselves; DECISIONS.md, 2026-12-11).
 * Every other query parameter and the fragment are dropped.
 */
export function pathOnlyUrl(href: string): string {
  const url = new URL(href);
  const kept = new URLSearchParams();
  for (const name of KEPT_PARAMS) {
    const value = url.searchParams.get(name);
    if (value) kept.set(name, value.slice(0, 64));
  }
  url.search = kept.toString();
  url.hash = "";
  return url.toString();
}
