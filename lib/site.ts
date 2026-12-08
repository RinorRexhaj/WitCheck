/**
 * The site's public origin, for absolute URLs in link previews. Never taken
 * from request headers, which a client controls (security review L3):
 * `SITE_URL` when set, else Vercel's own deployment URLs, else localhost.
 */
export function siteUrl(env: Record<string, string | undefined>): URL {
  if (env.SITE_URL) return new URL(env.SITE_URL);
  const vercelHost =
    env.VERCEL_ENV === "production"
      ? env.VERCEL_PROJECT_PRODUCTION_URL
      : env.VERCEL_URL;
  if (vercelHost) return new URL(`https://${vercelHost}`);
  return new URL(`http://localhost:${env.PORT ?? 3000}`);
}
