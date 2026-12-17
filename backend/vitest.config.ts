import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./tests/setupEnv.ts"],
    include: ["tests/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 15000,
  },
});
