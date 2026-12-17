import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { checkDatabaseHealth } from "./config/prisma.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { requestIdMiddleware } from "./middleware/requestId.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => String(res.locals.requestId ?? ""),
    }),
  );

  app.get("/api/v1/health", async (_req, res) => {
    const dbUp = await checkDatabaseHealth();
    const statusCode = dbUp ? 200 : 503;

    res.status(statusCode).json({
      data: {
        status: dbUp ? "ok" : "degraded",
        service: "flowforge-api",
        database: dbUp ? "up" : "down",
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
