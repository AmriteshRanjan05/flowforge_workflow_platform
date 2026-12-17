import { AppError } from "../../utils/appError.js";
import { buildPaginationMeta } from "../../utils/pagination.js";
import * as notificationsRepo from "./notifications.repository.js";
import type { ListNotificationsQuery } from "./notifications.schemas.js";

export async function listNotifications(
  organizationId: string,
  userId: string,
  query: ListNotificationsQuery,
) {
  const { total, unreadCount, items } = await notificationsRepo.listUserNotifications({
    organizationId,
    userId,
    page: query.page,
    limit: query.limit,
    unreadOnly: query.unreadOnly === "true",
  });

  return {
    items,
    unreadCount,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

export async function markAsRead(organizationId: string, userId: string, notificationId: string) {
  const updated = await notificationsRepo.markNotificationRead({
    organizationId,
    userId,
    notificationId,
  });
  if (!updated) {
    throw new AppError(404, "NOT_FOUND", "Notification not found");
  }
  return updated;
}

export async function markAllAsRead(organizationId: string, userId: string) {
  const count = await notificationsRepo.markAllNotificationsRead(organizationId, userId);
  return { updatedCount: count };
}
