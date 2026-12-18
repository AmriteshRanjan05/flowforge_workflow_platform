import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { createAuthRateLimiters, type AppRateLimiters } from "../../middleware/rateLimit.js";
import { requireOrgMembership, requireOrgRole } from "../../middleware/tenant.js";
import {
  createWorkflowHandler,
  getWorkflowHandler,
  listWorkflowsHandler,
  updateWorkflowHandler,
  updateWorkflowStatusHandler,
} from "./workflows.controller.js";

export function createWorkflowsRouter(limiters: AppRateLimiters = createAuthRateLimiters()) {
  const router = Router({ mergeParams: true });

  router.use(requireAuth, requireOrgMembership);

  router.get("/", limiters.orgReadLimiter, listWorkflowsHandler);
  router.get("/:workflowId", limiters.orgReadLimiter, getWorkflowHandler);
  router.post(
    "/",
    requireOrgRole("OWNER", "ADMIN"),
    limiters.orgWriteLimiter,
    limiters.orgTenantWriteLimiter,
    createWorkflowHandler,
  );
  router.patch(
    "/:workflowId",
    requireOrgRole("OWNER", "ADMIN"),
    limiters.orgWriteLimiter,
    limiters.orgTenantWriteLimiter,
    updateWorkflowHandler,
  );
  router.patch(
    "/:workflowId/status",
    requireOrgRole("OWNER", "ADMIN"),
    limiters.orgWriteLimiter,
    limiters.orgTenantWriteLimiter,
    updateWorkflowStatusHandler,
  );

  return router;
}

export const workflowsRouter = createWorkflowsRouter();
