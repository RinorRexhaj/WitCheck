import { cva, type VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** A short fact in a pill. Static text: never a live region. */
const badgeVariants = cva(
  "inline-flex min-h-6 items-center gap-1.5 rounded-full px-3 py-1 text-eyebrow font-semibold [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        neutral: "bg-chip text-ink",
        accent: "bg-accent-soft text-accent-soft-fg",
      },
      /** Mono capitals, for states like "Boss slain". */
      mono: { true: "font-mono tracking-[0.4px] uppercase", false: "" },
    },
    defaultVariants: { variant: "neutral", mono: false },
  },
);

export function Badge({
  variant,
  mono,
  className,
  children,
}: VariantProps<typeof badgeVariants> & {
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={cn(badgeVariants({ variant, mono }), className)}>
      {children}
    </span>
  );
}
