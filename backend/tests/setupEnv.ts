process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = "silent";
if (!process.env.DATABASE_URL || process.env.DATABASE_URL.endsWith("/flowforge")) {
  process.env.DATABASE_URL =
    "mysql://flowforge:flowforge_dev_password@localhost:3306/flowforge_test";
}
if (!process.env.SESSION_SECRET) {
  process.env.SESSION_SECRET = "test-only-flowforge-session-secret-at-least-32-chars";
}
