import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge must know index.css's own scales: without them it can't tell a size such as
 * text-body from a colour such as text-on-brass, and would drop one of the two.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["meta", "label", "body", "heading", "title", "reading"],
      color: [
        "ground", "raised", "ink", "muted", "faint", "rule", "brass", "on-brass", "danger", "ok", "paused",
        "brass-wash", "danger-wash", "brass-busy", "brass-hover", "preview-chosen",
      ],
      radius: ["sm"],
    },
  },
});

/** Joins class names; later Tailwind classes win over earlier ones (shadcn/ui's helper). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
