import type * as React from "react";
import { cn } from "@/lib/utils";

/** shadcn/ui Input, restyled to DESIGN.md: 44px, raised, faint border; brass on focus, danger when invalid. */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "min-h-11 w-full rounded-sm border border-faint bg-raised px-3 text-ink [transition:border-color_150ms_ease]",
        "placeholder:text-muted focus-visible:border-brass focus-visible:outline-offset-0 aria-invalid:border-danger",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
