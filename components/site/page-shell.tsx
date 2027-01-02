import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import type { NavHref } from "./nav";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/**
 * Header, page and footer. Siblings in a fragment, not in a wrapper: the page
 * transition treats each top-level element on its own and keeps the header
 * still (app/globals.css).
 */
export function PageShell({
  current,
  trailing,
  className,
  children,
}: {
  current?: NavHref;
  /** The streak pill (<StreakSlot />) on server-rendered pages. */
  trailing?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <>
      <SiteHeader current={current} trailing={trailing} />
      <main
        id="main"
        className={cn(
          "mx-auto flex w-full max-w-page flex-1 flex-col gap-6 px-4 py-6 md:gap-8 md:px-6 md:py-8",
          className,
        )}
      >
        {children}
      </main>
      <SiteFooter current={current} />
    </>
  );
}

/** A page's title and the line under it. */
export function PageIntro({
  title,
  children,
}: {
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex max-w-3xl flex-col gap-2">
      <h1 className="font-display text-display font-extrabold text-balance">
        {title}
      </h1>
      {children ? (
        <p className="text-body text-pretty text-muted">{children}</p>
      ) : null}
    </div>
  );
}
