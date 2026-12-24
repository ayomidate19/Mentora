import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // This package throws outside a Next.js server build. The tests are server code.
      "server-only": path.resolve(import.meta.dirname, "node_modules/server-only/empty.js"),
    } },
  test: { include: ["tests/**/*.test.ts"] },
});
