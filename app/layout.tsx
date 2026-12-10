import { Suspense, ViewTransition } from "react";
import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";

import { SiteAnalytics } from "@/components/site/analytics";
import { indexable } from "@/lib/seo";
import { siteUrl } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme";

import "./globals.css";

// Self-hosted at build time by next/font: no requests to Google at runtime.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});
const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-jetbrains-mono",
  display: "swap",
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
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetBrainsMono.variable}`}
    >
      <head>
        {/* Applies the saved or system theme before first paint. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh">
        <a
          href="#main"
          className="sr-only rounded-tile bg-btn px-4 py-3 font-semibold text-btn-fg focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50"
        >
          Skip to content
        </a>
        {/* Route changes cross-fade (200 ms; none under reduced motion,
            see globals.css). Browsers without View Transitions just cut. */}
        <ViewTransition>{children}</ViewTransition>
        {/* Page views (Vercel Web Analytics). It reads the URL, so it sits
            in its own Suspense boundary and never holds up a page. */}
        <Suspense fallback={null}>
          <SiteAnalytics />
        </Suspense>
      </body>
    </html>
  );
}
