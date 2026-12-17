import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { createAuthRateLimiters, type AppRateLimiters } from "../../middleware/rateLimit.js";
import { requireOrgMembership } from "../../middleware/tenant.js";
import { createCommentHandler, listCommentsHandler } from "./comments.controller.js";

export function createCommentsRouter(limiters: AppRateLimiters = createAuthRateLimiters()) {
  const router = Router({ mergeParams: true });

  router.use(requireAuth, requireOrgMembership);

  router.get("/", limiters.orgReadLimiter, listCommentsHandler);
  router.post("/", limiters.orgWriteLimiter, limiters.orgTenantWriteLimiter, createCommentHandler);

  return router;
}

export const commentsRouter = createCommentsRouter();
