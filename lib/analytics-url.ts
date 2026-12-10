/** A page URL with its query string and fragment removed, for analytics. */
export function pathOnlyUrl(href: string): string {
  const url = new URL(href);
  url.search = "";
  url.hash = "";
  return url.toString();
}
