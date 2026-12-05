import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Alert, restyled to DESIGN.md. Kankyō uses one kind: an error at the top of a form,
 * with a triangle glyph and words in the danger tone, fading in over 150ms.
 */
function Alert({ className, children, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(
        "flex items-start gap-2 rounded-sm border border-danger bg-danger-wash p-3 text-label text-ink",
        "transition-opacity duration-150 ease-[ease] starting:opacity-0",
        className,
      )}
      {...props}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="mt-[0.15em] flex-none text-danger">
        <path d="M7 1.5 13 12.5H1Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M7 5.5v3.2M7 10.2v.3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span>{children}</span>
    </div>
  );
}

export { Alert };
