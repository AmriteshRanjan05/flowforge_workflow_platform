import type { OrgRole } from "../../generated/prisma/enums.js";
import { AppError } from "../../utils/appError.js";
import { buildPaginationMeta } from "../../utils/pagination.js";
import * as instancesRepo from "./instances.repository.js";
import type {
  CreateInstanceInput,
  ListInstancesQuery,
  TransitionInstanceInput,
  UpdateInstanceInput,
} from "./instances.schemas.js";

export async function createInstance(
  organizationId: string,
  actorId: string,
  input: CreateInstanceInput,
) {
  const template = await instancesRepo.findTemplateWithInitialStage(
    organizationId,
    input.templateId,
  );

  if (!template) {
    throw new AppError(404, "NOT_FOUND", "Workflow template not found");
  }

  if (template.status !== "ACTIVE") {
    throw new AppError(
      409,
      "TEMPLATE_NOT_ACTIVE",
      "Workflow instances can only be created from ACTIVE templates",
    );
  }

  const initialStage = template.stages[0];
  if (!initialStage) {
    throw new AppError(409, "INVALID_TEMPLATE", "Workflow template has no initial stage");
  }

  if (input.assigneeId) {
    const validMember = await instancesRepo.isOrgMember(organizationId, input.assigneeId);
    if (!validMember) {
      throw new AppError(400, "INVALID_ASSIGNEE", "Assignee must be a member of this organization");
    }
  }

  return instancesRepo.createInstanceAtomic({
    organizationId,
    templateId: template.id,
    initialStageId: initialStage.id,
    initialStageName: initialStage.name,
    title: input.title,
    description: input.description ?? null,
    priority: input.priority,
    dueAt: input.dueAt ? new Date(input.dueAt) : null,
    assigneeId: input.assigneeId ?? null,
    createdById: actorId,
  });
}

export async function listInstances(organizationId: string, query: ListInstancesQuery) {
  const { total, items } = await instancesRepo.listInstances({
    organizationId,
    page: query.page,
    limit: query.limit,
    templateId: query.templateId,
    stageId: query.stageId,
    assigneeId: query.assigneeId,
    priority: query.priority,
    completed: query.completed,
    overdue: query.overdue,
    search: query.search,
  });

  return {
    items,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

export async function getInstanceDetail(
  organizationId: string,
  instanceId: string,
  actorRole: OrgRole,
) {
  const instance = await instancesRepo.findInstanceDetail(organizationId, instanceId);
  if (!instance) {
    throw new AppError(404, "NOT_FOUND", "Workflow instance not found");
  }

  const availableTransitions = instance.template.transitions
    .filter((t) => {
      if (t.fromStageId !== instance.currentStageId) return false;
      const allowed = Array.isArray(t.allowedRoles) ? (t.allowedRoles as string[]) : [];
      return allowed.includes(actorRole);
    })
    .map((t) => ({
      id: t.id,
      toStage: t.toStage,
    }));

  return {
    id: instance.id,
    organizationId: instance.organizationId,
    title: instance.title,
    description: instance.description,
    priority: instance.priority,
    dueAt: instance.dueAt,
    completedAt: instance.completedAt,
    createdAt: instance.createdAt,
    updatedAt: instance.updatedAt,
    template: {
      id: instance.template.id,
      name: instance.template.name,
      status: instance.template.status,
      stages: instance.template.stages,
    },
    currentStage: instance.currentStage,
    assignee: instance.assignee,
    createdBy: instance.createdBy,
    availableTransitions,
  };
}

export async function updateInstance(
  organizationId: string,
  instanceId: string,
  actorId: string,
  actorRole: OrgRole,
  input: UpdateInstanceInput,
) {
  const existing = await instancesRepo.findInstanceBasic(organizationId, instanceId);
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Workflow instance not found");
  }

  if (
    actorRole === "MEMBER" &&
    existing.createdById !== actorId &&
    existing.assigneeId !== actorId
  ) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Members may only edit instances they created or are assigned to",
    );
  }

  if (input.assigneeId) {
    const validMember = await instancesRepo.isOrgMember(organizationId, input.assigneeId);
    if (!validMember) {
      throw new AppError(400, "INVALID_ASSIGNEE", "Assignee must be a member of this organization");
    }
  }

  return instancesRepo.updateInstanceAtomic({
    organizationId,
    instanceId,
    actorId,
    previousAssigneeId: existing.assigneeId,
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.dueAt !== undefined ? { dueAt: input.dueAt ? new Date(input.dueAt) : null } : {}),
      ...(input.assigneeId !== undefined ? { assigneeId: input.assigneeId } : {}),
    },
  });
}

export async function transitionInstance(
  organizationId: string,
  instanceId: string,
  actorId: string,
  actorRole: OrgRole,
  input: TransitionInstanceInput,
) {
  return instancesRepo.transitionInstanceAtomic({
    organizationId,
    instanceId,
    actorId,
    actorRole,
    toStageId: input.toStageId,
    note: input.note,
  });
}
