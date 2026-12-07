import type { Metadata } from "next";

// Unlisted playtest: not linked from the site and kept out of search engines.
export const metadata: Metadata = {
  title: "Playtest",
  robots: { index: false, follow: false },
};

export default function PilotLayout({ children }: LayoutProps<"/pilot">) {
  return children;
}
