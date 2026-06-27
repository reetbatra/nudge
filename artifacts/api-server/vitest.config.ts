import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    alias: {
      "@workspace/db/schema": resolve(__dirname, "../../lib/db/src/schema/index.ts"),
      "@workspace/db": resolve(__dirname, "../../lib/db/src/index.ts"),
    },
  },
  resolve: {
    alias: {
      "@workspace/db/schema": resolve(__dirname, "../../lib/db/src/schema/index.ts"),
      "@workspace/db": resolve(__dirname, "../../lib/db/src/index.ts"),
    },
  },
});
