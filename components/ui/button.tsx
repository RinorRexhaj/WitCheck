import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * shadcn/ui button, restyled with the DESIGN.md tokens: every action goes
 * through it, so press and focus states live in one place. Sizes keep 44px+
 * targets.
 */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-card font-semibold whitespace-nowrap no-underline transition-[opacity,transform,background-color,color] duration-[120ms] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-disabled:opacity-60 aria-disabled:active:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-btn text-btn-fg hover:opacity-90",
        outline: "border-[1.5px] border-line bg-surface text-ink",
        ghost: "text-ink hover:bg-accent-soft",
      },
      size: {
        default: "h-[52px] px-5 text-base",
        sm: "h-11 px-4 text-sm",
        lg: "h-14 px-6 text-base",
        /** The main action of a screen: Play, Lock in. */
        xl: "h-16 px-6 text-lead",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
