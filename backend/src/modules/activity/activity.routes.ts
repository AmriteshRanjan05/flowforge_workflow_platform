import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { createAuthRateLimiters, type AppRateLimiters } from "../../middleware/rateLimit.js";
import { requireOrgMembership } from "../../middleware/tenant.js";
import { listActivityHandler } from "./activity.controller.js";

export function createActivityRouter(limiters: AppRateLimiters = createAuthRateLimiters()) {
  const router = Router({ mergeParams: true });

  router.use(requireAuth, requireOrgMembership);
  router.get("/", limiters.expensiveReadLimiter, listActivityHandler);

  return router;
}

export const activityRouter = createActivityRouter();
