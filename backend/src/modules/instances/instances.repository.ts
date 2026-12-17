import { prisma } from "../../config/prisma.js";
import type { OrgRole, Priority } from "../../generated/prisma/enums.js";
import { AppError } from "../../utils/appError.js";

export async function findTemplateWithInitialStage(organizationId: string, templateId: string) {
  return prisma.workflowTemplate.findFirst({
    where: { id: templateId, organizationId },
    include: {
      stages: {
        where: { isInitial: true },
        take: 1,
      },
    },
  });
}

export async function isOrgMember(organizationId: string, userId: string): Promise<boolean> {
  const membership = await prisma.membership.findUnique({
    where: {
      organizationId_userId: { organizationId, userId },
    },
    select: { id: true },
  });
  return Boolean(membership);
}

export async function createInstanceAtomic(params: {
  organizationId: string;
  templateId: string;
  initialStageId: string;
  initialStageName: string;
  title: string;
  description: string | null;
  priority: Priority;
  dueAt: Date | null;
  assigneeId: string | null;
  createdById: string;
}) {
  return prisma.$transaction(async (tx) => {
    const instance = await tx.workflowInstance.create({
      data: {
        organizationId: params.organizationId,
        templateId: params.templateId,
        currentStageId: params.initialStageId,
        title: params.title,
        description: params.description,
        priority: params.priority,
        dueAt: params.dueAt,
        assigneeId: params.assigneeId,
        createdById: params.createdById,
      },
      include: {
        template: { select: { id: true, name: true } },
        currentStage: { select: { id: true, name: true, position: true, isTerminal: true } },
        assignee: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    await tx.activityEvent.create({
      data: {
        organizationId: params.organizationId,
        instanceId: instance.id,
        actorId: params.createdById,
        eventType: "INSTANCE_CREATED",
        metadata: {
          title: instance.title,
          stage: params.initialStageName,
          priority: instance.priority,
        },
      },
    });

    if (params.assigneeId && params.assigneeId !== params.createdById) {
      await tx.notification.create({
        data: {
          organizationId: params.organizationId,
          userId: params.assigneeId,
          instanceId: instance.id,
          title: "Workflow assigned to you",
          message: `You were assigned "${instance.title}".`,
        },
      });
    }

    return instance;
  });
}

export async function listInstances(params: {
  organizationId: string;
  page: number;
  limit: number;
  templateId?: string;
  stageId?: string;
  assigneeId?: string;
  priority?: Priority;
  completed?: "true" | "false";
  overdue?: "true" | "false";
  search?: string;
}) {
  const now = new Date();
  const where = {
    organizationId: params.organizationId,
    ...(params.templateId ? { templateId: params.templateId } : {}),
    ...(params.stageId ? { currentStageId: params.stageId } : {}),
    ...(params.assigneeId ? { assigneeId: params.assigneeId } : {}),
    ...(params.priority ? { priority: params.priority } : {}),
    ...(params.completed === "true" ? { completedAt: { not: null } } : {}),
    ...(params.completed === "false" ? { completedAt: null } : {}),
    ...(params.overdue === "true" ? { completedAt: null, dueAt: { lt: now } } : {}),
    ...(params.overdue === "false"
      ? { OR: [{ completedAt: { not: null } }, { dueAt: null }, { dueAt: { gte: now } }] }
      : {}),
    ...(params.search
      ? {
          OR: [
            { title: { contains: params.search } },
            { description: { contains: params.search } },
          ],
        }
      : {}),
  };

  const [total, items] = await prisma.$transaction([
    prisma.workflowInstance.count({ where }),
    prisma.workflowInstance.findMany({
      where,
      skip: (params.page - 1) * params.limit,
      take: params.limit,
      orderBy: [{ completedAt: "asc" }, { dueAt: "asc" }, { createdAt: "desc" }],
      include: {
        template: { select: { id: true, name: true } },
        currentStage: { select: { id: true, name: true, position: true, isTerminal: true } },
        assignee: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    }),
  ]);

  return { total, items };
}

export async function findInstanceDetail(organizationId: string, instanceId: string) {
  return prisma.workflowInstance.findFirst({
    where: { id: instanceId, organizationId },
    include: {
      template: {
        select: {
          id: true,
          name: true,
          status: true,
          stages: { orderBy: { position: "asc" } },
          transitions: {
            include: {
              toStage: { select: { id: true, name: true, position: true, isTerminal: true } },
            },
          },
        },
      },
      currentStage: { select: { id: true, name: true, position: true, isTerminal: true } },
      assignee: { select: { id: true, name: true, email: true } },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });
}

export async function findInstanceBasic(organizationId: string, instanceId: string) {
  return prisma.workflowInstance.findFirst({
    where: { id: instanceId, organizationId },
  });
}

export async function updateInstanceAtomic(params: {
  organizationId: string;
  instanceId: string;
  actorId: string;
  previousAssigneeId: string | null;
  data: {
    title?: string;
    description?: string | null;
    priority?: Priority;
    dueAt?: Date | null;
    assigneeId?: string | null;
  };
}) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.workflowInstance.update({
      where: {
        id_organizationId: { id: params.instanceId, organizationId: params.organizationId },
      },
      data: params.data,
      include: {
        template: { select: { id: true, name: true } },
        currentStage: { select: { id: true, name: true, position: true, isTerminal: true } },
        assignee: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    await tx.activityEvent.create({
      data: {
        organizationId: params.organizationId,
        instanceId: updated.id,
        actorId: params.actorId,
        eventType: "INSTANCE_UPDATED",
        metadata: {
          title: updated.title,
          assigneeId: updated.assigneeId,
          priority: updated.priority,
        },
      },
    });

    if (
      params.data.assigneeId &&
      params.data.assigneeId !== params.previousAssigneeId &&
      params.data.assigneeId !== params.actorId
    ) {
      await tx.notification.create({
        data: {
          organizationId: params.organizationId,
          userId: params.data.assigneeId,
          instanceId: updated.id,
          title: "Workflow assigned to you",
          message: `You were assigned "${updated.title}".`,
        },
      });
    }

    return updated;
  });
}

export async function transitionInstanceAtomic(params: {
  organizationId: string;
  instanceId: string;
  actorId: string;
  actorRole: OrgRole;
  toStageId: string;
  note?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const instance = await tx.workflowInstance.findFirst({
      where: { id: params.instanceId, organizationId: params.organizationId },
      include: {
        currentStage: { select: { id: true, name: true } },
      },
    });

    if (!instance) {
      throw new AppError(404, "NOT_FOUND", "Workflow instance not found");
    }

    const transition = await tx.stageTransition.findUnique({
      where: {
        templateId_fromStageId_toStageId: {
          templateId: instance.templateId,
          fromStageId: instance.currentStageId,
          toStageId: params.toStageId,
        },
      },
      include: {
        toStage: { select: { id: true, name: true, position: true, isTerminal: true } },
      },
    });

    if (!transition || transition.organizationId !== params.organizationId) {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "Transition from the current stage to the requested stage is not permitted",
      );
    }

    const allowedRoles = Array.isArray(transition.allowedRoles)
      ? (transition.allowedRoles as string[])
      : [];
    if (!allowedRoles.includes(params.actorRole)) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Your organization role is not permitted to perform this stage transition",
      );
    }

    const completedAt = transition.toStage.isTerminal ? new Date() : null;

    const updated = await tx.workflowInstance.update({
      where: { id_organizationId: { id: instance.id, organizationId: params.organizationId } },
      data: {
        currentStageId: transition.toStage.id,
        completedAt,
      },
      include: {
        template: { select: { id: true, name: true } },
        currentStage: { select: { id: true, name: true, position: true, isTerminal: true } },
        assignee: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    await tx.activityEvent.create({
      data: {
        organizationId: params.organizationId,
        instanceId: instance.id,
        actorId: params.actorId,
        eventType: "INSTANCE_STAGE_CHANGED",
        metadata: {
          fromStage: instance.currentStage.name,
          toStage: transition.toStage.name,
          ...(params.note ? { note: params.note } : {}),
        },
      },
    });

    const recipientId =
      instance.assigneeId && instance.assigneeId !== params.actorId
        ? instance.assigneeId
        : instance.createdById !== params.actorId
          ? instance.createdById
          : null;

    if (recipientId) {
      await tx.notification.create({
        data: {
          organizationId: params.organizationId,
          userId: recipientId,
          instanceId: instance.id,
          title: "Workflow stage updated",
          message: `"${updated.title}" moved from ${instance.currentStage.name} to ${transition.toStage.name}.`,
        },
      });
    }

    return updated;
  });
}
