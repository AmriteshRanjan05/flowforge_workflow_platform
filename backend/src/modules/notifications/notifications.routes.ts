import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { createAuthRateLimiters, type AppRateLimiters } from "../../middleware/rateLimit.js";
import { requireOrgMembership } from "../../middleware/tenant.js";
import {
  listNotificationsHandler,
  markAllNotificationsReadHandler,
  markNotificationReadHandler,
} from "./notifications.controller.js";

export function createNotificationsRouter(limiters: AppRateLimiters = createAuthRateLimiters()) {
  const router = Router({ mergeParams: true });

  router.use(requireAuth, requireOrgMembership);

  router.get("/", limiters.orgReadLimiter, listNotificationsHandler);
  router.post(
    "/read-all",
    limiters.orgWriteLimiter,
    limiters.orgTenantWriteLimiter,
    markAllNotificationsReadHandler,
  );
  router.patch(
    "/:notificationId/read",
    limiters.orgWriteLimiter,
    limiters.orgTenantWriteLimiter,
    markNotificationReadHandler,
  );

  return router;
}

export const notificationsRouter = createNotificationsRouter();
