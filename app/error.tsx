"use client";

import Link from "next/link";

import { PageShell } from "@/components/site/page-shell";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <PageShell className="max-w-2xl">
      <h1 className="font-display text-display font-extrabold text-balance">
        Something went wrong
      </h1>
      <p className="text-muted">
        The page could not load. Try again, or come back in a moment.
      </p>
      <div className="flex gap-3">
        <Button type="button" size="sm" onClick={reset}>
          Try again
        </Button>
        <Link
          href="/"
          className="inline-flex h-11 items-center px-2 font-semibold"
        >
          Home
        </Link>
      </div>
    </PageShell>
  );
}
