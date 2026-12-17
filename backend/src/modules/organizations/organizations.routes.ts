import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { createAuthRateLimiters, type AppRateLimiters } from "../../middleware/rateLimit.js";
import { requireOrgMembership, requireOrgRole } from "../../middleware/tenant.js";
import {
  createOrgHandler,
  getOrgHandler,
  listOrgsHandler,
  updateOrgHandler,
} from "./organizations.controller.js";

export function createOrganizationsRouter(limiters: AppRateLimiters = createAuthRateLimiters()) {
  const router = Router();

  router.use(requireAuth);

  router.post("/", limiters.orgCreateLimiter, createOrgHandler);
  router.get("/", limiters.orgReadLimiter, listOrgsHandler);
  router.get("/:orgId", requireOrgMembership, limiters.orgReadLimiter, getOrgHandler);
  router.patch(
    "/:orgId",
    requireOrgMembership,
    requireOrgRole("OWNER", "ADMIN"),
    limiters.orgWriteLimiter,
    limiters.orgTenantWriteLimiter,
    updateOrgHandler,
  );

  return router;
}

export const organizationsRouter = createOrganizationsRouter();
