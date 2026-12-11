import { shareImageResponse } from "@/lib/share-image";

/**
 * `/s/<id>/card.png`: the shared result's link-preview image (lib/share-image).
 * It lives outside `/api/` because robots.txt closes that path, and X and
 * LinkedIn show no image they're told not to fetch. The `.png` suffix also
 * keeps proxy.ts from minting a player cookie for unfurlers.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/s/[id]/card.png">,
) {
  const { id } = await params;
  return shareImageResponse(id);
}
