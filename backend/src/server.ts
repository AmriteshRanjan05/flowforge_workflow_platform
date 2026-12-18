import type { Server } from "node:http";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { prisma } from "./config/prisma.js";

export const HTTP_SERVER_TIMEOUTS_MS = {
  requestTimeout: 30_000,
  headersTimeout: 10_000,
  keepAliveTimeout: 65_000,
} as const;

export function configureHttpServerTimeouts<
  T extends Pick<Server, "requestTimeout" | "headersTimeout" | "keepAliveTimeout">,
>(server: T): T {
  server.requestTimeout = HTTP_SERVER_TIMEOUTS_MS.requestTimeout;
  server.headersTimeout = HTTP_SERVER_TIMEOUTS_MS.headersTimeout;
  server.keepAliveTimeout = HTTP_SERVER_TIMEOUTS_MS.keepAliveTimeout;
  return server;
}

/* c8 ignore next 24 */
function startServer(): void {
  const app = createApp();
  const server = configureHttpServerTimeouts(
    app.listen(env.PORT, () => {
      logger.info({ port: env.PORT, env: env.NODE_ENV }, "FlowForge API server listening");
    }),
  );

  async function shutdown(signal: string): Promise<void> {
    logger.info({ signal }, "Shutting down FlowForge API server");
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  }

  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });

  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
}

if (process.env.NODE_ENV !== "test") {
  startServer();
}
