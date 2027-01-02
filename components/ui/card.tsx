import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * A panel. `raised` is the main card of a screen, `default` the ones beside
 * it, and `inset` a quieter box inside another card.
 */
const cardVariants = cva("flex min-w-0 flex-col border border-line", {
  variants: {
    variant: {
      raised: "gap-4 rounded-panel bg-raised p-4 sm:p-6",
      default: "gap-4 rounded-panel bg-surface p-4 sm:p-6",
      inset: "gap-3 rounded-card bg-sunken p-4",
    },
  },
  defaultVariants: { variant: "default" },
});

/** Renders a <section>, so give it a label; use `as="div"` for plain groups. */
export function Card({
  as: Tag = "section",
  variant,
  className,
  ...props
}: ComponentProps<"section"> &
  VariantProps<typeof cardVariants> & {
    as?: "section" | "div" | "li" | "aside";
  }) {
  // The element types share every prop used here; only the tag differs.
  const Component = Tag as "section";
  return (
    <Component
      className={cn(cardVariants({ variant }), className)}
      {...props}
    />
  );
}
