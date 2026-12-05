/**
 * The top bar once for each current page, for the layout check (shell-layout.test.ts). Built and
 * served like the CSP gallery.
 */
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/martian-mono";
import "../../src/index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ShellBar, type ShellPage } from "../../src/components/shell-bar";
import { UiProviders } from "../../src/providers";

const PAGES: ShellPage[] = ["board", "instances", "activity"];

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <UiProviders>
      {PAGES.map((page) => (
        <div key={page} data-current={page} className="mb-8">
          <ShellBar username="owner" current={page} onLogout={() => undefined} />
        </div>
      ))}
    </UiProviders>
  </StrictMode>,
);
void document.fonts.ready.then(() => document.body.setAttribute("data-ready", ""));
