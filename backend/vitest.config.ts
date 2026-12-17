import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./tests/setupEnv.ts"],
    include: ["tests/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 15000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/generated/**", "src/server.ts", "src/types/**"],
    },
  },
});
