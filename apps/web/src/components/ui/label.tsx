import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Label as in its Base UI registry: a plain <label>, restyled to DESIGN.md at label
 * size, a touch heavier than body text.
 */
function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label data-slot="label" className={cn("text-label font-[550]", className)} {...props} />;
}

export { Label };
