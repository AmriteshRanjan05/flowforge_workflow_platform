import { AppError } from "../../utils/appError.js";
import { buildPaginationMeta } from "../../utils/pagination.js";
import * as workflowsRepo from "./workflows.repository.js";
import type {
  CreateWorkflowInput,
  ListWorkflowsQuery,
  UpdateWorkflowInput,
  UpdateWorkflowStatusInput,
} from "./workflows.schemas.js";

function validateWorkflowGraph(
  stages: CreateWorkflowInput["stages"],
  transitions: CreateWorkflowInput["transitions"],
): void {
  const names = new Set<string>();
  const positions = new Set<number>();
  let initialCount = 0;
  let terminalCount = 0;

  for (const stage of stages) {
    if (names.has(stage.name)) {
      throw new AppError(400, "INVALID_WORKFLOW_GRAPH", `Duplicate stage name: ${stage.name}`);
    }
    if (positions.has(stage.position)) {
      throw new AppError(
        400,
        "INVALID_WORKFLOW_GRAPH",
        `Duplicate stage position: ${stage.position}`,
      );
    }
    names.add(stage.name);
    positions.add(stage.position);
    if (stage.isInitial) initialCount += 1;
    if (stage.isTerminal) terminalCount += 1;
  }

  if (initialCount !== 1) {
    throw new AppError(
      400,
      "INVALID_WORKFLOW_GRAPH",
      "Workflow must have exactly one initial stage",
    );
  }

  if (terminalCount < 1) {
    throw new AppError(
      400,
      "INVALID_WORKFLOW_GRAPH",
      "Workflow must have at least one terminal stage",
    );
  }

  const seenEdges = new Set<string>();
  for (const t of transitions) {
    if (!names.has(t.fromStageName) || !names.has(t.toStageName)) {
      throw new AppError(
        400,
        "INVALID_WORKFLOW_GRAPH",
        `Transition references unknown stage (${t.fromStageName} -> ${t.toStageName})`,
      );
    }
    if (t.fromStageName === t.toStageName) {
      throw new AppError(
        400,
        "INVALID_WORKFLOW_GRAPH",
        `Self-transition is not permitted (${t.fromStageName})`,
      );
    }
    const key = `${t.fromStageName}::${t.toStageName}`;
    if (seenEdges.has(key)) {
      throw new AppError(400, "INVALID_WORKFLOW_GRAPH", `Duplicate transition: ${key}`);
    }
    seenEdges.add(key);
  }
}

export async function listWorkflows(organizationId: string, query: ListWorkflowsQuery) {
  const { total, items } = await workflowsRepo.listWorkflows({
    organizationId,
    page: query.page,
    limit: query.limit,
    status: query.status,
    search: query.search,
  });

  return {
    items,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

export async function getWorkflow(organizationId: string, workflowId: string) {
  const workflow = await workflowsRepo.findWorkflowById(organizationId, workflowId);
  if (!workflow) {
    throw new AppError(404, "NOT_FOUND", "Workflow template not found");
  }
  return workflow;
}

export async function createWorkflow(
  organizationId: string,
  actorId: string,
  input: CreateWorkflowInput,
) {
  validateWorkflowGraph(input.stages, input.transitions);
  return workflowsRepo.createWorkflowTemplate({ organizationId, actorId, input });
}

export async function updateWorkflow(
  organizationId: string,
  workflowId: string,
  actorId: string,
  input: UpdateWorkflowInput,
) {
  const existing = await workflowsRepo.findWorkflowById(organizationId, workflowId);
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Workflow template not found");
  }

  if ((input.stages && !input.transitions) || (!input.stages && input.transitions)) {
    throw new AppError(
      400,
      "INVALID_WORKFLOW_UPDATE",
      "Both stages and transitions must be provided together when editing workflow structure",
    );
  }

  if (input.stages && input.transitions) {
    if (existing._count.instances > 0) {
      throw new AppError(
        409,
        "TEMPLATE_IN_USE",
        "Cannot replace stages on a workflow template that already has instances",
      );
    }
    validateWorkflowGraph(input.stages, input.transitions);
  }

  return workflowsRepo.updateWorkflowTemplate({
    organizationId,
    workflowId,
    actorId,
    input,
  });
}

export async function changeWorkflowStatus(
  organizationId: string,
  workflowId: string,
  actorId: string,
  input: UpdateWorkflowStatusInput,
) {
  const existing = await workflowsRepo.findWorkflowById(organizationId, workflowId);
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Workflow template not found");
  }

  return workflowsRepo.updateWorkflowStatus({
    organizationId,
    workflowId,
    actorId,
    status: input.status,
  });
}
