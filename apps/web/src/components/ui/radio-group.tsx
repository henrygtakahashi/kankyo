import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Radio Group, restyled to DESIGN.md as a segmented control. Tab reaches the checked
 * item and the arrow keys move and check (Radix). The checked segment is raised and bordered, so
 * the choice never rests on colour alone, at the same weight as the others so nothing shifts.
 */
function RadioGroup({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      className={cn("inline-flex rounded-[4px] border border-rule bg-ground p-0.5", className)}
      {...props}
    />
  );
}

function RadioGroupItem({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        "relative inline-flex min-h-7 cursor-pointer items-center rounded-sm border border-transparent px-3 text-muted select-none",
        "focus-visible:outline-offset-1 data-[state=checked]:border-faint data-[state=checked]:bg-raised data-[state=checked]:text-ink",
        "hover:data-[state=unchecked]:text-ink",
        className,
      )}
      {...props}
    />
  );
}

export { RadioGroup, RadioGroupItem };
