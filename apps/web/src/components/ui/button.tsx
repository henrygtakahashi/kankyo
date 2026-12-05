import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Button, restyled to DESIGN.md (ADR-0014). Presses scale to 0.97 (none under reduced
 * motion); colour changes are 150ms. Every variant keeps a 1px border so heights never shift.
 */
const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 rounded-sm border border-transparent font-sans leading-none",
    "cursor-pointer [-webkit-tap-highlight-color:transparent] disabled:cursor-default",
    "[transition:transform_160ms_var(--ease-out),background-color_150ms_ease,border-color_150ms_ease]",
    "active:not-disabled:[transform:scale(0.97)] motion-reduce:active:not-disabled:[transform:none]",
  ],
  {
    variants: {
      variant: {
        /** The one main action of a form: full width, brass. */
        primary:
          "min-h-10 w-full bg-brass px-4 text-body font-semibold text-on-brass aria-busy:bg-brass-busy hover:not-disabled:bg-brass-hover",
        /** A secondary control in a bar, such as Log out. */
        quiet:
          "min-h-8 border-rule bg-transparent px-3 text-label font-medium text-ink hover:not-disabled:border-faint hover:not-disabled:bg-brass-wash",
        /** Underlined text that acts, such as "Use a different code". */
        link: "min-h-8 justify-self-start bg-transparent p-0 text-label font-medium text-muted underline decoration-1 underline-offset-[0.2em] hover:text-ink",
        /** An Action on a Widget, in mono. Unavailable: dashed. */
        action:
          "min-h-8 border-faint bg-transparent px-3 font-mono text-meta font-medium text-ink narrow:px-2 disabled:border-dashed disabled:text-muted hover:not-disabled:border-brass hover:not-disabled:bg-brass-wash",
        /** Resume while paused: the Widget's primary action, same height as the Actions. */
        resume:
          "min-h-8 bg-brass px-3 text-label font-semibold text-on-brass narrow:px-2 disabled:border-dashed disabled:border-faint disabled:bg-transparent disabled:text-muted hover:not-disabled:bg-brass-hover",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

function Button({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp data-slot="button" data-variant={variant} className={cn(buttonVariants({ variant, className }))} {...props} />;
}

export { Button, buttonVariants };
