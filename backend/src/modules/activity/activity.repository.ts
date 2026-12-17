import { prisma } from "../../config/prisma.js";

export async function listActivity(params: {
  organizationId: string;
  page: number;
  limit: number;
  instanceId?: string;
  eventType?: string;
}) {
  const where = {
    organizationId: params.organizationId,
    ...(params.instanceId ? { instanceId: params.instanceId } : {}),
    ...(params.eventType ? { eventType: params.eventType } : {}),
  };

  const [total, items] = await prisma.$transaction([
    prisma.activityEvent.count({ where }),
    prisma.activityEvent.findMany({
      where,
      skip: (params.page - 1) * params.limit,
      take: params.limit,
      orderBy: { createdAt: "desc" },
      include: {
        actor: { select: { id: true, name: true, email: true } },
        instance: { select: { id: true, title: true } },
      },
    }),
  ]);

  return { total, items };
}
