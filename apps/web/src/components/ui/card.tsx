import type * as React from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Card, restyled to DESIGN.md: a raised surface with a 1px rule, no shadow. `render`
 * lets a Widget be an <article> (Base UI's useRender).
 */
function Card({ className, render, ...props }: useRender.ComponentProps<"div">) {
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">({ className: cn("rounded-sm border border-rule bg-raised", className) }, props, {
      "data-slot": "card",
    } as React.ComponentProps<"div">),
  });
}

export { Card };
