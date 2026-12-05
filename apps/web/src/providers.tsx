import { CSPProvider } from "@base-ui/react/csp-provider";
import type { ReactNode } from "react";

/**
 * Wraps every page (the app, the design preview, the CSP gallery). Base UI never renders a
 * <style> element: Kankyō's CSP blocks them (ticket 04), and the parts that would need one
 * (ScrollArea, Select with alignItemWithTrigger) are not used (ADR-0014).
 */
export function UiProviders({ children }: { children: ReactNode }) {
  return <CSPProvider disableStyleElements>{children}</CSPProvider>;
}
