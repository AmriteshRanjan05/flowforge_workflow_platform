import { prisma } from "../../config/prisma.js";

export async function listUserNotifications(params: {
  organizationId: string;
  userId: string;
  page: number;
  limit: number;
  unreadOnly?: boolean;
}) {
  const where = {
    organizationId: params.organizationId,
    userId: params.userId,
    ...(params.unreadOnly ? { isRead: false } : {}),
  };

  const [total, unreadCount, items] = await prisma.$transaction([
    prisma.notification.count({ where }),
    prisma.notification.count({
      where: { organizationId: params.organizationId, userId: params.userId, isRead: false },
    }),
    prisma.notification.findMany({
      where,
      skip: (params.page - 1) * params.limit,
      take: params.limit,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return { total, unreadCount, items };
}

export async function markNotificationRead(params: {
  organizationId: string;
  userId: string;
  notificationId: string;
}) {
  const existing = await prisma.notification.findFirst({
    where: {
      id: params.notificationId,
      organizationId: params.organizationId,
      userId: params.userId,
    },
  });

  if (!existing) return null;

  return prisma.notification.update({
    where: { id_organizationId: { id: existing.id, organizationId: params.organizationId } },
    data: { isRead: true },
  });
}

export async function markAllNotificationsRead(organizationId: string, userId: string) {
  const result = await prisma.notification.updateMany({
    where: { organizationId, userId, isRead: false },
    data: { isRead: true },
  });
  return result.count;
}
