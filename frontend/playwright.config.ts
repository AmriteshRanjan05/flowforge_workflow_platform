import { defineConfig } from "@playwright/test";

const env =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: env.CI ? 1 : 0,
  timeout: 45_000,
  reporter: env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:5173",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "npm --prefix ../backend run start",
      url: "http://localhost:4000/api/v1/health",
      reuseExistingServer: !env.CI,
      timeout: 60_000,
      env: {
        NODE_ENV: "development",
        PORT: "4000",
        CORS_ORIGIN: "http://localhost:5173",
        DATABASE_URL:
          env.DATABASE_URL ?? "mysql://flowforge:flowforge_dev_password@127.0.0.1:3306/flowforge",
        SESSION_SECRET: env.SESSION_SECRET ?? "e2e-local-only-session-secret-32-characters-min",
        LOG_LEVEL: "warn",
        TRUST_PROXY: "0",
      },
    },
    {
      command: "npm run preview -- --port 5173 --strictPort",
      url: "http://localhost:5173",
      reuseExistingServer: !env.CI,
      timeout: 60_000,
      env: {
        VITE_API_BASE_URL: "http://localhost:4000/api/v1",
      },
    },
  ],
});
