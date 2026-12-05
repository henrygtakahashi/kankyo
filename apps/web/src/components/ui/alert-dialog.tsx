import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Alert Dialog on Base UI, restyled to DESIGN.md: a flat raised panel with a hairline,
 * over a dimmed page. It confirms what can't be undone, such as deleting an Instance; a click
 * outside doesn't dismiss it, Escape and Cancel do. It fades and settles from 0.98 over 150ms,
 * with no movement under reduced motion. Checked under the CSP in the gallery (ADR-0014).
 */
const AlertDialog = AlertDialogPrimitive.Root;
const AlertDialogTrigger = AlertDialogPrimitive.Trigger;
const AlertDialogClose = AlertDialogPrimitive.Close;

function AlertDialogContent({ className, children, ...props }: AlertDialogPrimitive.Popup.Props) {
  return (
    <AlertDialogPrimitive.Portal>
      <AlertDialogPrimitive.Backdrop
        data-slot="alert-dialog-backdrop"
        className={cn(
          "fixed inset-0 z-10 bg-ink/40 dark:bg-ground/70",
          "transition-opacity duration-150 ease-[ease] data-ending-style:opacity-0 data-starting-style:opacity-0",
        )}
      />
      <AlertDialogPrimitive.Popup
        data-slot="alert-dialog-content"
        className={cn(
          "fixed top-1/2 left-1/2 z-10 grid w-[min(26rem,calc(100vw-2rem))] -translate-1/2 gap-4 rounded-sm border border-rule bg-raised p-6",
          "[transition:opacity_150ms_var(--ease-out),scale_150ms_var(--ease-out)]",
          "data-ending-style:opacity-0 data-starting-style:scale-98 data-starting-style:opacity-0 motion-reduce:data-starting-style:scale-100",
          typeof className === "string" ? className : undefined,
        )}
        {...props}
      >
        {children}
      </AlertDialogPrimitive.Popup>
    </AlertDialogPrimitive.Portal>
  );
}

function AlertDialogTitle({ className, ...props }: AlertDialogPrimitive.Title.Props) {
  return (
    <AlertDialogPrimitive.Title
      data-slot="alert-dialog-title"
      className={cn("text-heading font-semibold text-balance", typeof className === "string" ? className : undefined)}
      {...props}
    />
  );
}

function AlertDialogDescription({ className, ...props }: AlertDialogPrimitive.Description.Props) {
  return (
    <AlertDialogPrimitive.Description
      data-slot="alert-dialog-description"
      className={cn("text-pretty text-muted", typeof className === "string" ? className : undefined)}
      {...props}
    />
  );
}

/** The dialog's buttons, right-aligned: Cancel first, the destructive one last. */
function AlertDialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="alert-dialog-footer" className={cn("mt-2 flex justify-end gap-3", className)} {...props} />;
}

export {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
};
