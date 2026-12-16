import Link from "next/link";

import { SiteHeader } from "@/components/site/site-header";
import { Button } from "@/components/ui/button";

/** Unknown pages and share links that don't exist. */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main
        id="main"
        className="mx-auto flex w-full max-w-xl flex-col gap-4 px-5 pt-10 pb-10"
      >
        <h1 className="font-display text-h2 font-bold lg:text-4xl">
          This page could not be found
        </h1>
        <p className="text-muted">
          The link may be mistyped, or the result it pointed to doesn&apos;t
          exist.
        </p>
        <Button asChild size="lg">
          <Link href="/">Take on today&apos;s boss</Link>
        </Button>
      </main>
    </>
  );
}
