import { Slot } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Card, restyled to DESIGN.md: a raised surface with a 1px rule, no shadow. asChild
 * lets a Widget be an <article>.
 */
function Card({ className, asChild = false, ...props }: React.ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div";
  return <Comp data-slot="card" className={cn("rounded-sm border border-rule bg-raised", className)} {...props} />;
}

export { Card };
