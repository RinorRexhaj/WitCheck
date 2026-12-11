import type { NextRequest } from "next/server";

import { toResponse } from "@/lib/api/http";
import { apiError, ogQuerySchema } from "@/lib/contracts/api";
import { shareImageResponse } from "@/lib/share-image";

/**
 * The older address of a share image, `?share=<id>`. Pages now point at
 * `/s/<id>/card.png` (lib/share.ts `shareImagePath`), because robots.txt
 * closes `/api/` and X and LinkedIn won't fetch an image it disallows.
 */
export async function GET(request: NextRequest) {
  const parsed = ogQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsed.success) return toResponse(apiError(400, "invalid_request"));
  return shareImageResponse(parsed.data.share);
}
