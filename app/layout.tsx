import { Suspense } from "react";
import type { Metadata } from "next";
import {
  Plus_Jakarta_Sans,
  Red_Hat_Mono,
  Rubik,
  Space_Grotesk,
} from "next/font/google";

import { SiteAnalytics } from "@/components/site/analytics";
import { indexable } from "@/lib/seo";
import { siteUrl } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme";

import "./globals.css";

// Self-hosted at build time by next/font: no requests to Google at runtime.
const rubik = Rubik({
  subsets: ["latin"],
  variable: "--font-rubik",
  display: "swap",
});
const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});
const redHatMono = Red_Hat_Mono({
  subsets: ["latin"],
  variable: "--font-red-hat-mono",
  display: "swap",
});
// Only for the words inside puzzle drawings, which name it (lib/puzzles/svg.ts):
// loaded when a drawing needs it, so it costs other pages nothing.
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  // Absolute preview URLs (og:image) resolve against this, never the Host
  // header (lib/site.ts).
  metadataBase: siteUrl(process.env),
  title: { default: "WitCheck · Turing Trap", template: "%s · WitCheck" },
  description:
    "Can you outwit today's AI? A two-minute daily puzzle run against a real AI model.",
  applicationName: "WitCheck",
  // Link previews; the image is app/opengraph-image.tsx unless a page draws
  // its own (shared results).
  openGraph: {
    siteName: "WitCheck",
    type: "website",
    locale: "en",
  },
  twitter: { card: "summary_large_image" },
  // Search engines index only the live site (lib/seo.ts).
  robots: indexable(process.env) ? undefined : { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${rubik.variable} ${plusJakarta.variable} ${redHatMono.variable} ${spaceGrotesk.variable}`}
    >
      <head>
        {/* Applies a saved light theme before first paint (lib/theme.ts). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      {/* A column, so the footer sits at the bottom of short pages. */}
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only rounded-tile bg-btn px-4 py-3 font-semibold text-btn-fg focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50"
        >
          Skip to content
        </a>
        {children}
        {/* Page views (Vercel Web Analytics). It reads the URL, so it sits
            in its own Suspense boundary and never holds up a page. */}
        <Suspense fallback={null}>
          <SiteAnalytics />
        </Suspense>
      </body>
    </html>
  );
}
