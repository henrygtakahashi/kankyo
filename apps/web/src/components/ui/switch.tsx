import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Switch on Base UI, restyled to DESIGN.md: a 36×20 track with a hairline, brass when
 * on, the thumb sliding in 150ms (none under reduced motion). On or off is also said by the
 * thumb's position and by the words beside it, never by colour alone. Role switch, toggled with
 * Space or a click.
 */
function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "relative inline-flex h-5 w-9 flex-none cursor-pointer items-center rounded-full border border-faint bg-ground",
        "[transition:background-color_150ms_ease,border-color_150ms_ease] data-checked:border-brass data-checked:bg-brass",
        "data-disabled:cursor-default data-disabled:opacity-60",
        typeof className === "string" ? className : undefined,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "block size-3.5 translate-x-0.5 rounded-full bg-muted",
          "[transition:translate_150ms_var(--ease-out),background-color_150ms_ease] motion-reduce:transition-none",
          "data-checked:translate-x-[1.05rem] data-checked:bg-on-brass",
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
