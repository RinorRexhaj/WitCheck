import type { MetadataRoute } from "next";

import { siteUrl } from "./site";

type Env = Record<string, string | undefined>;

/**
 * Whether search engines may index this deployment: only the live site.
 * Vercel previews (and any build that isn't production with a SITE_URL)
 * tell every crawler to stay out, so pilot previews never show up in search.
 */
export function indexable(env: Env): boolean {
  if (env.VERCEL_ENV) return env.VERCEL_ENV === "production";
  return env.NODE_ENV === "production" && Boolean(env.SITE_URL);
}

/**
 * Paths crawlers skip even on the live site: the API, the invite-only pilot
 * and development tools. Personal pages (/results, /share, /s/…) stay
 * crawlable so their `noindex` is seen.
 */
export const DISALLOWED_PATHS = ["/api/", "/pilot", "/dev/"];

/**
 * Personal pages that also get an `X-Robots-Tag: noindex` header
 * (next.config.ts), as path patterns. Their `noindex` meta tag alone can
 * arrive after `<head>` for crawlers that get streamed metadata (Googlebot
 * among them, for /s/'s generateMetadata); a header is there from the first
 * byte. `/s/:id` matches one segment, so the share image at
 * `/s/<id>/card.png` is left alone.
 */
export const NOINDEX_HEADER_PATHS = ["/s/:id", "/results", "/share", "/play"];

/**
 * Crawlers that collect pages to train AI models. They're kept out entirely
 * (DECISIONS.md, 2026-12-10): daily puzzles must stay fresh for the models
 * players compete against (PUZZLES.md rule 2). Search engines, and AI tools
 * fetching a page for a user, aren't affected. Google-Extended is allowed on
 * purpose (DECISIONS.md, 2026-12-11), so Gemini can cite WitCheck.
 */
export const AI_TRAINING_CRAWLERS = [
  "GPTBot",
  "ClaudeBot",
  "anthropic-ai",
  "Applebot-Extended",
  "CCBot",
  "Bytespider",
  "meta-externalagent",
];

export function robotsFor(env: Env): MetadataRoute.Robots {
  if (!indexable(env)) return { rules: { userAgent: "*", disallow: "/" } };
  const base = siteUrl(env);
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: DISALLOWED_PATHS },
      { userAgent: AI_TRAINING_CRAWLERS, disallow: "/" },
    ],
    sitemap: new URL("/sitemap.xml", base).toString(),
  };
}

/** The public, stable pages worth listing. */
export const SITEMAP_PAGES: {
  path: string;
  changeFrequency: "daily" | "weekly" | "monthly";
  priority: number;
}[] = [
  { path: "/", changeFrequency: "daily", priority: 1 },
  { path: "/days", changeFrequency: "daily", priority: 0.7 },
  { path: "/rules", changeFrequency: "weekly", priority: 0.7 },
  { path: "/roster", changeFrequency: "daily", priority: 0.6 },
  { path: "/suggest", changeFrequency: "monthly", priority: 0.4 },
  { path: "/feedback", changeFrequency: "monthly", priority: 0.2 },
];

/**
 * The fixed pages (no lastModified: with Cache Components, `new Date()` here
 * would make the sitemap dynamic), then each finished day of the archive with
 * its own date. Empty on previews.
 */
export function sitemapFor(
  env: Env,
  days: { gameNumber: number; day: string }[] = [],
): MetadataRoute.Sitemap {
  if (!indexable(env)) return [];
  const base = siteUrl(env);
  return [
    ...SITEMAP_PAGES.map(({ path, changeFrequency, priority }) => ({
      url: new URL(path, base).toString(),
      changeFrequency,
      priority,
    })),
    ...days.map(({ gameNumber, day }) => ({
      url: new URL(`/days/${gameNumber}`, base).toString(),
      lastModified: day,
      changeFrequency: "yearly" as const,
      priority: 0.5,
    })),
  ];
}

/** /llms.txt: a plain summary of the site for AI tools (llmstxt.org). */
export function llmsTxt(env: Env): string {
  const base = siteUrl(env);
  const url = (path: string) => new URL(path, base).toString();
  return `# WitCheck

> WitCheck is a daily browser game platform. Its first game, Turing Trap, is a two-minute daily run of 5 puzzle rounds in which people try to beat a real AI model, "the boss". The boss's answers were recorded ahead of time, several runs per puzzle, and players are scored against its fixed "par". The Rules page says exactly how each boss was run.

Every day at 00:00 UTC there are five new rounds, the same for everyone. Round 5 counts double. Answers and the boss's results are revealed to a player after they answer each round; the whole day, answers included, is published on the Past days pages once it's over at 00:00 UTC, never before.

## Pages

- [Today's game](${url("/")}): the daily boss, the Humans vs AI score, and the way in to today's rounds.
- [Past days](${url("/days")}): the puzzles of every finished day that someone played, the right answers, the AI boss's own replies and how people did, published after the day ends at 00:00 UTC.
- [Rules of engagement](${url("/rules")}): how each AI boss was run (model, provider, settings, number of runs), how answers are graded, and how the par is set.
- [Boss roster](${url("/roster")}): every AI boss so far and humanity's record against each.
- [Stump the AI](${url("/suggest")}): players can suggest puzzles that might fool an AI.
- [Feedback](${url("/feedback")}): bug reports and feedback.

## Notes

- The game is free to play and needs no account.
- Shared result links (/s/…) show one player's score and solved squares, never the answers.
`;
}

/**
 * schema.org WebSite data for the home page, as a JSON string safe to put
 * inside a <script> (a "<" can't close it).
 */
export function websiteJsonLd(env: Env): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "WitCheck",
    alternateName: "WitCheck · Turing Trap",
    url: siteUrl(env).toString(),
    description:
      "Can you outwit today's AI? A two-minute daily puzzle run against a real AI model.",
  }).replace(/</g, "\\u003c");
}
