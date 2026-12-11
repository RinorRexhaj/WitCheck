"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

import { pathOnlyUrl } from "@/lib/analytics-url";

/**
 * Vercel Web Analytics (page views, no cookies). Only the path and
 * `utm_source` are sent: other query strings (feedback context, any token)
 * are dropped before anything
 * leaves the browser. Off outside Vercel deployments in practice: the script
 * it loads is served by Vercel.
 */
export function SiteAnalytics() {
  return <Analytics beforeSend={pathOnly} />;
}

function pathOnly(event: BeforeSendEvent): BeforeSendEvent {
  return { ...event, url: pathOnlyUrl(event.url) };
}
