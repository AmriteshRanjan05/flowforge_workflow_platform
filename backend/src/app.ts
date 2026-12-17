import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import swaggerUi from "swagger-ui-express";
import yaml from "yaml";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { checkDatabaseHealth } from "./config/prisma.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { createCsrfOriginMiddleware, requireJsonContentType } from "./middleware/csrf.js";
import { createAuthRateLimiters, type AuthRateLimitOptions } from "./middleware/rateLimit.js";
import { requestIdMiddleware } from "./middleware/requestId.js";
import { activityRouter } from "./modules/activity/activity.routes.js";
import { createAuthRouter } from "./modules/auth/auth.routes.js";
import { commentsRouter } from "./modules/comments/comments.routes.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import { instancesRouter } from "./modules/instances/instances.routes.js";
import {
  createInvitationsAcceptRouter,
  orgMembershipsRouter,
} from "./modules/memberships/memberships.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";
import { organizationsRouter } from "./modules/organizations/organizations.routes.js";
import { workflowsRouter } from "./modules/workflows/workflows.routes.js";

function loadOpenApiSpec(): Record<string, unknown> {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const candidateLocal = path.resolve(currentDir, "docs/openapi.yaml");
  const candidateSrc = path.resolve(process.cwd(), "src/docs/openapi.yaml");
  const specPath = fs.existsSync(candidateLocal) ? candidateLocal : candidateSrc;
  const raw = fs.readFileSync(specPath, "utf8");
  return yaml.parse(raw) as Record<string, unknown>;
}

export interface AppOptions {
  trustProxy?: number;
  rateLimits?: AuthRateLimitOptions;
}

export function createApp(options: AppOptions = {}) {
  const app = express();
  const trustProxy = options.trustProxy ?? env.TRUST_PROXY;
  const authRateLimiters = createAuthRateLimiters(options.rateLimits);

  const allowedCorsOrigins = new Set(
    env.CORS_ORIGIN.split(",")
      .map((s) => s.trim().replace(/\/+$/, ""))
      .filter(Boolean),
  );

  app.set("trust proxy", trustProxy);
  app.disable("x-powered-by");
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedCorsOrigins.has(origin.replace(/\/+$/, ""))) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(cookieParser());
  app.use(createCsrfOriginMiddleware());
  app.use(requireJsonContentType);
  app.use(express.json({ limit: "1mb" }));
  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => String(res.locals.requestId ?? ""),
    }),
  );

  const openApiSpec = loadOpenApiSpec();
  app.get("/api/docs.json", (_req, res) => {
    res.status(200).json(openApiSpec);
  });
  app.use(
    "/api/docs",
    (_req: express.Request, res: express.Response, next: express.NextFunction) => {
      res.removeHeader("Content-Security-Policy");
      next();
    },
    swaggerUi.serve,
    swaggerUi.setup(openApiSpec),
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

  app.use("/api/v1/auth", createAuthRouter(authRateLimiters));
  app.use(
    "/api/v1/invitations",
    createInvitationsAcceptRouter(authRateLimiters.inviteAcceptLimiter),
  );
  app.use("/api/v1/orgs", organizationsRouter);
  app.use("/api/v1/orgs/:orgId", orgMembershipsRouter);
  app.use("/api/v1/orgs/:orgId/workflows", workflowsRouter);
  app.use("/api/v1/orgs/:orgId/instances", instancesRouter);
  app.use("/api/v1/orgs/:orgId/instances/:instanceId/comments", commentsRouter);
  app.use("/api/v1/orgs/:orgId/activity", activityRouter);
  app.use("/api/v1/orgs/:orgId/notifications", notificationsRouter);
  app.use("/api/v1/orgs/:orgId/dashboard", dashboardRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
