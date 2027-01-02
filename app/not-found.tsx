import Link from "next/link";

import { PageShell } from "@/components/site/page-shell";
import { Button } from "@/components/ui/button";

/** Unknown pages and share links that don't exist. */
export default function NotFound() {
  return (
    <PageShell className="max-w-2xl">
      <h1 className="font-display text-display font-extrabold text-balance">
        This page could not be found
      </h1>
      <p className="text-muted">
        The link may be mistyped, or the result it pointed to doesn&apos;t
        exist.
      </p>
      <Button asChild size="lg" className="self-start">
        <Link href="/">Take on today&apos;s boss</Link>
      </Button>
    </PageShell>
  );
}
