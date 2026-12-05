import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    conditions: ["source"],
    // The web app's "@/..." imports (shadcn/ui convention), as in apps/web/vite.config.ts.
    alias: { "@": fileURLToPath(new URL("./apps/web/src", import.meta.url)) },
  },
  ssr: { resolve: { conditions: ["source"] } },
  test: {
    include: ["apps/*/test/**/*.test.ts", "packages/*/test/**/*.test.ts", "apps/*/src/**/*.test.{ts,tsx}"],
  },
});
