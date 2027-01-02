import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";

import { StreakPill } from "@/components/game/streak-pill";
import { loadMyRecord } from "@/lib/me";

async function Streak() {
  let streak = 0;
  try {
    streak = (await loadMyRecord())?.streak ?? 0;
  } catch (error) {
    // Next.js signals "render this per request" with an error of its own.
    unstable_rethrow(error);
    // A pill is never worth a page: pages like /rules still open.
    console.error("streak pill:", error);
  }
  return streak > 0 ? <StreakPill streak={streak} /> : null;
}

/** The player's streak for the header, streamed in; nothing without one. */
export function StreakSlot() {
  return (
    <Suspense fallback={null}>
      <Streak />
    </Suspense>
  );
}
