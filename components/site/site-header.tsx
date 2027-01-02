import Link from "next/link";
import type { ReactNode } from "react";

import { BrandMark } from "./brand-mark";
import { MenuButton } from "./menu-button";
import { NAV_LINKS, type NavHref } from "./nav";
import { ThemeToggle } from "./theme-toggle";

type SiteHeaderProps = {
  current?: NavHref;
  /**
   * Items before the theme toggle: the streak pill. Passed in by server
   * pages, because the error page is a client component and uses this too.
   */
  trailing?: ReactNode;
};

/**
 * The sticky site header, on one row at every width: the links move into the
 * menu below `lg`, and the tagline appears once there is room for it.
 */
export function SiteHeader({ current, trailing }: SiteHeaderProps) {
  return (
    <header className="site-header sticky top-0 z-30 border-b border-line bg-bg">
      <div className="mx-auto flex max-w-page items-center justify-between gap-4 px-4 py-2 md:px-6">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-tile font-display text-lead font-bold text-ink no-underline"
          >
            <BrandMark className="size-8" />
            WitCheck
          </Link>
          <span className="hidden text-small text-muted min-[1200px]:inline">
            Can you outwit today&apos;s AI?
          </span>
        </div>
        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={current === link.href ? "page" : undefined}
                  className="inline-flex min-h-11 items-center rounded-card px-2.5 text-small font-semibold text-muted transition-colors duration-[90ms] hover:bg-surface hover:text-ink aria-[current=page]:bg-raised aria-[current=page]:text-ink"
                >
                  {link.short ?? link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          {trailing}
          <ThemeToggle />
          <MenuButton current={current} />
        </div>
      </div>
    </header>
  );
}
