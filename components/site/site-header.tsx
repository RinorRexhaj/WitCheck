import Link from "next/link";
import type { ReactNode } from "react";

import { BrandMark } from "./brand-mark";
import { MenuButton } from "./menu-button";
import { NAV_LINKS, type NavHref } from "./nav";
import { ThemeToggle } from "./theme-toggle";

type SiteHeaderProps = {
  current?: NavHref;
  /** Short context next to the logo, e.g. "Daily #[N] · results". */
  subtitle?: string;
  /** Extra items before the theme toggle, e.g. the streak pill. */
  trailing?: ReactNode;
};

export function SiteHeader({ current, subtitle, trailing }: SiteHeaderProps) {
  return (
    <header className="site-header border-b border-faint">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-3 gap-y-2 px-5 py-4 lg:gap-x-6 lg:px-8">
        <span className="flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 font-display text-lg font-bold tracking-[0.01em] text-ink no-underline lg:text-xl"
          >
            <BrandMark className="size-6 lg:size-7" />
            WitCheck
          </Link>
          {subtitle ? (
            // Part of the title, not a fourth nav link. Left out on the
            // narrowest phones, where it pushed the buttons to a second row.
            <span className="hidden text-small text-muted min-[400px]:inline">
              <span aria-hidden className="mr-2">
                /
              </span>
              {subtitle}
            </span>
          ) : null}
        </span>
        {subtitle ? null : (
          <span className="hidden text-small text-muted lg:inline">
            Can you outwit today&apos;s AI?
          </span>
        )}
        <nav aria-label="Main" className="hidden flex-1 lg:block">
          <ul className="flex gap-5 text-sm">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={current === link.href ? "page" : undefined}
                  className="inline-flex min-h-11 min-w-11 items-center text-muted aria-[current=page]:font-semibold aria-[current=page]:text-ink"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {trailing}
          <ThemeToggle />
          <MenuButton current={current} />
        </div>
      </div>
    </header>
  );
}
