import { cva, type VariantProps } from "class-variance-authority";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Button on Base UI, restyled to DESIGN.md (ADR-0014). A native <button>; `render`
 * swaps the element when needed. Presses scale to 0.97 (none under reduced
 * motion); colour changes are 150ms. Every variant keeps a 1px border so heights never shift.
 */
const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 rounded-sm border border-transparent font-sans leading-none",
    "cursor-pointer [-webkit-tap-highlight-color:transparent] data-disabled:cursor-default",
    "[transition:transform_160ms_var(--ease-out),background-color_150ms_ease,border-color_150ms_ease]",
    "active:not-data-disabled:[transform:scale(0.97)] motion-reduce:active:not-data-disabled:[transform:none]",
  ],
  {
    variants: {
      variant: {
        /** The one main action of a form: full width, brass. Unavailable: dashed, like an Action. */
        primary: [
          "min-h-10 w-full bg-brass px-4 text-body font-semibold text-on-brass aria-busy:bg-brass-busy hover:not-disabled:bg-brass-hover",
          "disabled:not-aria-busy:border-dashed disabled:not-aria-busy:border-faint disabled:not-aria-busy:bg-transparent disabled:not-aria-busy:text-muted",
        ],
        /** A secondary control in a bar, such as Log out. */
        quiet:
          "min-h-8 border-rule bg-transparent px-3 text-label font-medium text-ink disabled:text-muted hover:not-disabled:border-faint hover:not-disabled:bg-brass-wash",
        /** What can't be undone, such as deleting an Instance: outlined in the danger tone. */
        danger:
          "min-h-8 border-danger bg-transparent px-3 text-label font-medium text-danger hover:not-disabled:bg-danger-wash",
        /** Underlined text that acts, such as "Use a different code". */
        link: "min-h-8 justify-self-start bg-transparent p-0 text-label font-medium text-muted underline decoration-1 underline-offset-[0.2em] hover:text-ink",
        /** An Action on a Widget, in mono. Unavailable, or waiting while busy (still focusable): dashed. */
        action:
          "min-h-8 border-faint bg-transparent px-3 font-mono text-meta font-medium text-ink narrow:px-2 data-disabled:border-dashed data-disabled:text-muted hover:not-data-disabled:border-brass hover:not-data-disabled:bg-brass-wash",
        /** Resume while paused: the Widget's primary action, same height as the Actions. */
        resume:
          "min-h-8 bg-brass px-3 text-label font-semibold text-on-brass narrow:px-2 data-disabled:border-dashed data-disabled:border-faint data-disabled:bg-transparent data-disabled:text-muted hover:not-data-disabled:bg-brass-hover",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

function Button({ className, variant, ...props }: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-variant={variant}
      className={cn(buttonVariants({ variant, className: typeof className === "string" ? className : undefined }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
