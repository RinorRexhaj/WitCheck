export type NavHref =
  "/" | "/roster" | "/days" | "/rules" | "/suggest" | "/feedback";

export type NavLink = {
  href: NavHref;
  label: string;
  /** For the header, where six links share one row. */
  short?: string;
};

export const NAV_LINKS: NavLink[] = [
  { href: "/", label: "Today" },
  { href: "/roster", label: "Boss roster" },
  { href: "/days", label: "Past days" },
  { href: "/rules", label: "Rules of engagement", short: "Rules" },
  { href: "/suggest", label: "Stump the AI" },
  { href: "/feedback", label: "Feedback" },
];
