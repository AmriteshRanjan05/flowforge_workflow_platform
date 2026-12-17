import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { createAuthRateLimiters, type AppRateLimiters } from "../../middleware/rateLimit.js";
import { requireOrgMembership } from "../../middleware/tenant.js";
import { getDashboardHandler } from "./dashboard.controller.js";

export function createDashboardRouter(limiters: AppRateLimiters = createAuthRateLimiters()) {
  const router = Router({ mergeParams: true });

  router.use(requireAuth, requireOrgMembership);
  router.get("/", limiters.expensiveReadLimiter, getDashboardHandler);

  return router;
}

export const dashboardRouter = createDashboardRouter();
