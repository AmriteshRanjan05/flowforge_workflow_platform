import { prisma } from "../../config/prisma.js";
import type { TemplateStatus } from "../../generated/prisma/enums.js";
import type { CreateWorkflowInput, UpdateWorkflowInput } from "./workflows.schemas.js";

export async function listWorkflows(params: {
  organizationId: string;
  page: number;
  limit: number;
  status?: TemplateStatus;
  search?: string;
}) {
  const where = {
    organizationId: params.organizationId,
    ...(params.status ? { status: params.status } : {}),
    ...(params.search
      ? {
          OR: [{ name: { contains: params.search } }, { description: { contains: params.search } }],
        }
      : {}),
  };

  const [total, items] = await prisma.$transaction([
    prisma.workflowTemplate.count({ where }),
    prisma.workflowTemplate.findMany({
      where,
      skip: (params.page - 1) * params.limit,
      take: params.limit,
      orderBy: { updatedAt: "desc" },
      include: {
        stages: { orderBy: { position: "asc" } },
        _count: { select: { instances: true } },
      },
    }),
  ]);

  return { total, items };
}

export async function findWorkflowById(organizationId: string, workflowId: string) {
  return prisma.workflowTemplate.findFirst({
    where: { id: workflowId, organizationId },
    include: {
      stages: { orderBy: { position: "asc" } },
      transitions: {
        include: {
          fromStage: { select: { id: true, name: true, position: true } },
          toStage: { select: { id: true, name: true, position: true } },
        },
      },
      _count: { select: { instances: true } },
    },
  });
}

export async function createWorkflowTemplate(params: {
  organizationId: string;
  actorId: string;
  input: CreateWorkflowInput;
}) {
  return prisma.$transaction(async (tx) => {
    const template = await tx.workflowTemplate.create({
      data: {
        organizationId: params.organizationId,
        name: params.input.name,
        description: params.input.description ?? null,
        status: params.input.status,
        createdById: params.actorId,
      },
    });

    const stageIdByName = new Map<string, string>();
    for (const stage of params.input.stages) {
      const created = await tx.workflowStage.create({
        data: {
          organizationId: params.organizationId,
          templateId: template.id,
          name: stage.name,
          position: stage.position,
          isInitial: stage.isInitial,
          isTerminal: stage.isTerminal,
        },
      });
      stageIdByName.set(stage.name, created.id);
    }

    for (const transition of params.input.transitions) {
      const fromStageId = stageIdByName.get(transition.fromStageName)!;
      const toStageId = stageIdByName.get(transition.toStageName)!;
      await tx.stageTransition.create({
        data: {
          organizationId: params.organizationId,
          templateId: template.id,
          fromStageId,
          toStageId,
          allowedRoles: transition.allowedRoles,
        },
      });
    }

    await tx.activityEvent.create({
      data: {
        organizationId: params.organizationId,
        actorId: params.actorId,
        eventType: "WORKFLOW_CREATED",
        metadata: { templateId: template.id, name: template.name, status: template.status },
      },
    });

    return tx.workflowTemplate.findFirst({
      where: { id: template.id, organizationId: params.organizationId },
      include: {
        stages: { orderBy: { position: "asc" } },
        transitions: {
          include: {
            fromStage: { select: { id: true, name: true, position: true } },
            toStage: { select: { id: true, name: true, position: true } },
          },
        },
      },
    });
  });
}

export async function updateWorkflowTemplate(params: {
  organizationId: string;
  workflowId: string;
  actorId: string;
  input: UpdateWorkflowInput;
}) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.workflowTemplate.update({
      where: {
        id_organizationId: { id: params.workflowId, organizationId: params.organizationId },
      },
      data: {
        ...(params.input.name !== undefined ? { name: params.input.name } : {}),
        ...(params.input.description !== undefined
          ? { description: params.input.description }
          : {}),
      },
    });

    if (params.input.stages && params.input.transitions) {
      await tx.stageTransition.deleteMany({
        where: { templateId: params.workflowId, organizationId: params.organizationId },
      });
      await tx.workflowStage.deleteMany({
        where: { templateId: params.workflowId, organizationId: params.organizationId },
      });

      const stageIdByName = new Map<string, string>();
      for (const stage of params.input.stages) {
        const created = await tx.workflowStage.create({
          data: {
            organizationId: params.organizationId,
            templateId: params.workflowId,
            name: stage.name,
            position: stage.position,
            isInitial: stage.isInitial,
            isTerminal: stage.isTerminal,
          },
        });
        stageIdByName.set(stage.name, created.id);
      }

      for (const transition of params.input.transitions) {
        await tx.stageTransition.create({
          data: {
            organizationId: params.organizationId,
            templateId: params.workflowId,
            fromStageId: stageIdByName.get(transition.fromStageName)!,
            toStageId: stageIdByName.get(transition.toStageName)!,
            allowedRoles: transition.allowedRoles,
          },
        });
      }
    }

    await tx.activityEvent.create({
      data: {
        organizationId: params.organizationId,
        actorId: params.actorId,
        eventType: "WORKFLOW_UPDATED",
        metadata: { templateId: updated.id, name: updated.name },
      },
    });

    return tx.workflowTemplate.findFirst({
      where: { id: params.workflowId, organizationId: params.organizationId },
      include: {
        stages: { orderBy: { position: "asc" } },
        transitions: {
          include: {
            fromStage: { select: { id: true, name: true, position: true } },
            toStage: { select: { id: true, name: true, position: true } },
          },
        },
      },
    });
  });
}

export async function updateWorkflowStatus(params: {
  organizationId: string;
  workflowId: string;
  actorId: string;
  status: TemplateStatus;
}) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.workflowTemplate.update({
      where: {
        id_organizationId: { id: params.workflowId, organizationId: params.organizationId },
      },
      data: { status: params.status },
    });

    await tx.activityEvent.create({
      data: {
        organizationId: params.organizationId,
        actorId: params.actorId,
        eventType: "WORKFLOW_STATUS_CHANGED",
        metadata: { templateId: updated.id, name: updated.name, status: updated.status },
      },
    });

    return updated;
  });
}
