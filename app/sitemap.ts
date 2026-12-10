import type { MetadataRoute } from "next";

import { sitemapFor } from "@/lib/seo";

/** sitemap.xml: the public pages of the live site (empty on previews). */
export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapFor(process.env);
}
