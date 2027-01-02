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
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-card font-semibold whitespace-nowrap no-underline disabled:pointer-events-none disabled:opacity-60 aria-disabled:opacity-60 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "keycap border-btn border-b-btn-lip bg-btn text-btn-fg hover:opacity-95",
        outline: "keycap bg-surface text-ink hover:bg-chip",
        ghost: "text-ink hover:bg-chip",
      },
      size: {
        default: "min-h-12 px-5 text-small",
        sm: "min-h-11 px-4 text-small",
        lg: "min-h-12 px-6 text-small",
        /** A square icon button; give it an aria-label. */
        icon: "size-11",
        /** The main action of a screen: Play, Lock in. */
        xl: "min-h-14 px-6 text-body",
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
