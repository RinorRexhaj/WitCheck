import { BRAND_ACCENT, MARK_POINTS } from "@/lib/brand";

/**
 * The WitCheck mark (lib/brand.ts) for the page. Decorative: it always sits
 * next to the "WitCheck" wordmark, which names the link.
 */
export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 64 64"
      className={`shrink-0 ${className}`}
      focusable="false"
    >
      <rect width="64" height="64" rx="14" fill={BRAND_ACCENT} />
      <polyline
        points={MARK_POINTS}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
