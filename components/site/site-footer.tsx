import Link from "next/link";

import type { NavHref } from "./nav";

const FOOTER_LINKS = [
  { href: "/roster", label: "Boss roster" },
  { href: "/days", label: "Past days" },
  { href: "/rules", label: "Rules of engagement" },
  { href: "/rules#how-it-works", label: "How it works" },
  { href: "/suggest", label: "Stump the AI" },
  { href: "/feedback", label: "Feedback" },
];

/** The links again at the end of every page except a round being played. */
export function SiteFooter({ current }: { current?: NavHref }) {
  return (
    <footer className="border-t border-line bg-sunken">
      <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-6 md:px-6">
        <nav aria-label="Footer">
          <ul className="flex flex-wrap items-center gap-x-4">
            {FOOTER_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={current === link.href ? "page" : undefined}
                  className="inline-flex min-h-11 min-w-11 items-center text-eyebrow font-semibold text-muted transition-colors duration-[90ms] hover:text-ink aria-[current=page]:text-ink"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="eyebrow normal-case">UTC daily reset · 00:00</p>
      </div>
    </footer>
  );
}
