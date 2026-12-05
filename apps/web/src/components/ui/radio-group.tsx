import { Radio } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Radio Group on Base UI, restyled to DESIGN.md as a segmented control. Tab reaches the
 * checked item and the arrow keys move and check. Each item is a native <button role="radio">.
 * The checked segment is raised and bordered, so the choice never rests on colour alone, at the
 * same weight as the others so nothing shifts.
 */
function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
  return (
    <RadioGroupPrimitive
      data-slot="radio-group"
      className={cn("inline-flex rounded-[4px] border border-rule bg-ground p-0.5", typeof className === "string" ? className : undefined)}
      {...props}
    />
  );
}

function RadioGroupItem({ className, ...props }: Omit<Radio.Root.Props, "render" | "nativeButton">) {
  return (
    <Radio.Root
      data-slot="radio-group-item"
      nativeButton
      render={<button type="button" />}
      className={cn(
        "relative inline-flex min-h-7 cursor-pointer items-center rounded-sm border border-transparent px-3 text-muted select-none",
        "focus-visible:outline-offset-1 data-checked:border-faint data-checked:bg-raised data-checked:text-ink",
        "hover:data-unchecked:text-ink",
        typeof className === "string" ? className : undefined,
      )}
      {...props}
    />
  );
}

export { RadioGroup, RadioGroupItem };
