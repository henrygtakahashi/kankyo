import type { ReactNode } from "react";
import { copy } from "../lib/copy";
import { ThemeSwitch } from "./theme-switch";

/** The foot of every page: where this Kankyō lives, and the theme for this device. */
/** The page foot. `children` are extra controls for signed-in pages, placed before the theme switch. */
export function PageFoot({ children }: { children?: ReactNode }) {
  return (
    <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-rule px-6 pt-3 pb-4 text-muted narrow:px-4">
      <p className="mono">
        {copy.footLocal} · {window.location.host}
      </p>
      {children ? (
        <div className="flex flex-wrap items-start justify-end gap-x-6 gap-y-3">
          {children}
          <ThemeSwitch />
        </div>
      ) : (
        <ThemeSwitch />
      )}
    </footer>
  );
}
