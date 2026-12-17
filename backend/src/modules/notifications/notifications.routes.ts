import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireOrgMembership } from "../../middleware/tenant.js";
import {
  listNotificationsHandler,
  markAllNotificationsReadHandler,
  markNotificationReadHandler,
} from "./notifications.controller.js";

export const notificationsRouter = Router({ mergeParams: true });

notificationsRouter.use(requireAuth, requireOrgMembership);

notificationsRouter.get("/", listNotificationsHandler);
notificationsRouter.post("/read-all", markAllNotificationsReadHandler);
notificationsRouter.patch("/:notificationId/read", markNotificationReadHandler);
