import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Badge, restyled to DESIGN.md as the Status mark: a mono word and a glyph in a 1px
 * frame of the same tone. The glyph and the word carry the status; the tone only repeats it.
 */
const badgeVariants = cva(
  "inline-flex items-center gap-[0.4em] rounded-sm border border-current px-[0.45rem] py-[0.15rem] font-mono text-meta leading-[1.4] font-medium whitespace-nowrap",
  {
    variants: {
      tone: {
        ok: "text-ok",
        danger: "text-danger",
        muted: "text-muted",
      },
    },
    defaultVariants: { tone: "muted" },
  },
);

function Badge({ className, tone, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ tone }), className)} {...props} />;
}

export { Badge };
