import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { cachedArchiveSitemap } from "@/lib/archive-cache";
import { indexable, sitemapFor } from "@/lib/seo";
import { puzzleDay } from "@/lib/time";

/**
 * sitemap.xml: the public pages and every finished day of the archive
 * (lib/seo.ts). Read at request time; empty on previews, and without the
 * database it still lists the fixed pages.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!indexable(process.env)) return [];
  await connection();
  let days: { gameNumber: number; day: string }[] = [];
  try {
    days = await cachedArchiveSitemap(puzzleDay(new Date()));
  } catch (error) {
    console.error("sitemap: could not read finished days", error);
  }
  return sitemapFor(process.env, days);
}
