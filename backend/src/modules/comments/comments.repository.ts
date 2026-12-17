import { prisma } from "../../config/prisma.js";

export async function findInstanceInOrg(organizationId: string, instanceId: string) {
  return prisma.workflowInstance.findFirst({
    where: { id: instanceId, organizationId },
    select: { id: true, title: true, assigneeId: true, createdById: true },
  });
}

export async function listComments(params: {
  organizationId: string;
  instanceId: string;
  page: number;
  limit: number;
}) {
  const where = {
    organizationId: params.organizationId,
    instanceId: params.instanceId,
  };

  const [total, items] = await prisma.$transaction([
    prisma.comment.count({ where }),
    prisma.comment.findMany({
      where,
      skip: (params.page - 1) * params.limit,
      take: params.limit,
      orderBy: { createdAt: "asc" },
      include: {
        author: { select: { id: true, name: true, email: true } },
      },
    }),
  ]);

  return { total, items };
}

export async function createCommentAtomic(params: {
  organizationId: string;
  instanceId: string;
  instanceTitle: string;
  authorId: string;
  body: string;
  notifyUserId: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const comment = await tx.comment.create({
      data: {
        organizationId: params.organizationId,
        instanceId: params.instanceId,
        authorId: params.authorId,
        body: params.body,
      },
      include: {
        author: { select: { id: true, name: true, email: true } },
      },
    });

    await tx.activityEvent.create({
      data: {
        organizationId: params.organizationId,
        instanceId: params.instanceId,
        actorId: params.authorId,
        eventType: "COMMENT_ADDED",
        metadata: { commentId: comment.id },
      },
    });

    if (params.notifyUserId && params.notifyUserId !== params.authorId) {
      await tx.notification.create({
        data: {
          organizationId: params.organizationId,
          userId: params.notifyUserId,
          instanceId: params.instanceId,
          title: "New comment on workflow",
          message: `New comment on "${params.instanceTitle}".`,
        },
      });
    }

    return comment;
  });
}
