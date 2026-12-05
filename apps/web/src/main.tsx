import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/martian-mono";
import "./index.css";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { UiProviders } from "./providers";
import { router } from "./router";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <UiProviders>
      <RouterProvider router={router} />
    </UiProviders>
  </StrictMode>,
);
