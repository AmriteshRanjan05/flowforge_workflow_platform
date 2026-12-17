import type { Request, Response } from "express";
import { parseWithSchema } from "../../utils/validation.js";
import {
  createWorkflowSchema,
  listWorkflowsQuerySchema,
  updateWorkflowSchema,
  updateWorkflowStatusSchema,
  workflowIdParamSchema,
} from "./workflows.schemas.js";
import * as workflowsService from "./workflows.service.js";

export async function listWorkflowsHandler(req: Request, res: Response): Promise<void> {
  const query = parseWithSchema(listWorkflowsQuerySchema, req.query);
  const { items, meta } = await workflowsService.listWorkflows(
    req.orgContext!.organizationId,
    query,
  );
  res.status(200).json({ data: items, meta });
}

export async function getWorkflowHandler(req: Request, res: Response): Promise<void> {
  const workflowId = parseWithSchema(workflowIdParamSchema, req.params.workflowId);
  const workflow = await workflowsService.getWorkflow(req.orgContext!.organizationId, workflowId);
  res.status(200).json({ data: workflow });
}

export async function createWorkflowHandler(req: Request, res: Response): Promise<void> {
  const input = parseWithSchema(createWorkflowSchema, req.body);
  const created = await workflowsService.createWorkflow(
    req.orgContext!.organizationId,
    req.authUser!.id,
    input,
  );
  res.status(201).json({ data: created });
}

export async function updateWorkflowHandler(req: Request, res: Response): Promise<void> {
  const workflowId = parseWithSchema(workflowIdParamSchema, req.params.workflowId);
  const input = parseWithSchema(updateWorkflowSchema, req.body);
  const updated = await workflowsService.updateWorkflow(
    req.orgContext!.organizationId,
    workflowId,
    req.authUser!.id,
    input,
  );
  res.status(200).json({ data: updated });
}

export async function updateWorkflowStatusHandler(req: Request, res: Response): Promise<void> {
  const workflowId = parseWithSchema(workflowIdParamSchema, req.params.workflowId);
  const input = parseWithSchema(updateWorkflowStatusSchema, req.body);
  const updated = await workflowsService.changeWorkflowStatus(
    req.orgContext!.organizationId,
    workflowId,
    req.authUser!.id,
    input,
  );
  res.status(200).json({ data: updated });
}
