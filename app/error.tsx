"use client";

import Link from "next/link";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main" className="mx-auto flex max-w-xl flex-col gap-4 px-5 py-12">
      <h1 className="font-display text-2xl font-bold">Something went wrong</h1>
      <p className="text-muted">
        The page could not load. Try again, or come back in a moment.
      </p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={reset}
          className="h-11 rounded-[14px] bg-btn px-5 font-semibold text-btn-fg"
        >
          Try again
        </button>
        <Link
          href="/"
          className="inline-flex h-11 items-center px-2 font-semibold"
        >
          Home
        </Link>
      </div>
    </main>
  );
}
