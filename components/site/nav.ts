export type NavHref = "/" | "/roster" | "/rules" | "/suggest" | "/feedback";

export const NAV_LINKS: { href: NavHref; label: string }[] = [
  { href: "/", label: "Today" },
  { href: "/roster", label: "Boss roster" },
  { href: "/rules", label: "Rules of engagement" },
  { href: "/suggest", label: "Stump the AI" },
  { href: "/feedback", label: "Feedback" },
];
