import type { Request, Response } from "express";
import { parseWithSchema } from "../../utils/validation.js";
import {
  createInstanceSchema,
  instanceIdParamSchema,
  listInstancesQuerySchema,
  transitionInstanceSchema,
  updateInstanceSchema,
} from "./instances.schemas.js";
import * as instancesService from "./instances.service.js";

export async function listInstancesHandler(req: Request, res: Response): Promise<void> {
  const query = parseWithSchema(listInstancesQuerySchema, req.query);
  const { items, meta } = await instancesService.listInstances(
    req.orgContext!.organizationId,
    query,
  );
  res.status(200).json({ data: items, meta });
}

export async function createInstanceHandler(req: Request, res: Response): Promise<void> {
  const input = parseWithSchema(createInstanceSchema, req.body);
  const created = await instancesService.createInstance(
    req.orgContext!.organizationId,
    req.authUser!.id,
    input,
  );
  res.status(201).json({ data: created });
}

export async function getInstanceHandler(req: Request, res: Response): Promise<void> {
  const instanceId = parseWithSchema(instanceIdParamSchema, req.params.instanceId);
  const instance = await instancesService.getInstanceDetail(
    req.orgContext!.organizationId,
    instanceId,
    req.orgContext!.role,
  );
  res.status(200).json({ data: instance });
}

export async function updateInstanceHandler(req: Request, res: Response): Promise<void> {
  const instanceId = parseWithSchema(instanceIdParamSchema, req.params.instanceId);
  const input = parseWithSchema(updateInstanceSchema, req.body);
  const updated = await instancesService.updateInstance(
    req.orgContext!.organizationId,
    instanceId,
    req.authUser!.id,
    req.orgContext!.role,
    input,
  );
  res.status(200).json({ data: updated });
}

export async function transitionInstanceHandler(req: Request, res: Response): Promise<void> {
  const instanceId = parseWithSchema(instanceIdParamSchema, req.params.instanceId);
  const input = parseWithSchema(transitionInstanceSchema, req.body);
  const updated = await instancesService.transitionInstance(
    req.orgContext!.organizationId,
    instanceId,
    req.authUser!.id,
    req.orgContext!.role,
    input,
  );
  res.status(200).json({ data: updated });
}
