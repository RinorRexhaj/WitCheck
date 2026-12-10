import type { MetadataRoute } from "next";

import { robotsFor } from "@/lib/seo";

/** robots.txt: open on the live site, closed on previews (lib/seo.ts). */
export default function robots(): MetadataRoute.Robots {
  return robotsFor(process.env);
}
