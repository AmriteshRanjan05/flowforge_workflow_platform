import type { Request, Response } from "express";
import { parseWithSchema } from "../../utils/validation.js";
import {
  listNotificationsQuerySchema,
  notificationIdParamSchema,
} from "./notifications.schemas.js";
import * as notificationsService from "./notifications.service.js";

export async function listNotificationsHandler(req: Request, res: Response): Promise<void> {
  const query = parseWithSchema(listNotificationsQuerySchema, req.query);
  const { items, unreadCount, meta } = await notificationsService.listNotifications(
    req.orgContext!.organizationId,
    req.authUser!.id,
    query,
  );
  res.status(200).json({ data: items, meta: { ...meta, unreadCount } });
}

export async function markNotificationReadHandler(req: Request, res: Response): Promise<void> {
  const notificationId = parseWithSchema(notificationIdParamSchema, req.params.notificationId);
  const updated = await notificationsService.markAsRead(
    req.orgContext!.organizationId,
    req.authUser!.id,
    notificationId,
  );
  res.status(200).json({ data: updated });
}

export async function markAllNotificationsReadHandler(req: Request, res: Response): Promise<void> {
  const result = await notificationsService.markAllAsRead(
    req.orgContext!.organizationId,
    req.authUser!.id,
  );
  res.status(200).json({ data: result });
}
