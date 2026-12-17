import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { createAuthRateLimiters, type AppRateLimiters } from "../../middleware/rateLimit.js";
import { requireOrgMembership } from "../../middleware/tenant.js";
import {
  createInstanceHandler,
  getInstanceHandler,
  listInstancesHandler,
  transitionInstanceHandler,
  updateInstanceHandler,
} from "./instances.controller.js";

export function createInstancesRouter(limiters: AppRateLimiters = createAuthRateLimiters()) {
  const router = Router({ mergeParams: true });

  router.use(requireAuth, requireOrgMembership);

  router.get("/", limiters.orgReadLimiter, listInstancesHandler);
  router.post("/", limiters.orgWriteLimiter, limiters.orgTenantWriteLimiter, createInstanceHandler);
  router.get("/:instanceId", limiters.orgReadLimiter, getInstanceHandler);
  router.patch(
    "/:instanceId",
    limiters.orgWriteLimiter,
    limiters.orgTenantWriteLimiter,
    updateInstanceHandler,
  );
  router.post(
    "/:instanceId/transition",
    limiters.orgWriteLimiter,
    limiters.orgTenantWriteLimiter,
    transitionInstanceHandler,
  );

  return router;
}

export const instancesRouter = createInstancesRouter();
