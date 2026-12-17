import type { Request, Response } from "express";
import { parseWithSchema } from "../../utils/validation.js";
import { createOrgSchema, updateOrgSchema } from "./organizations.schemas.js";
import * as orgService from "./organizations.service.js";

export async function createOrgHandler(req: Request, res: Response): Promise<void> {
  const input = parseWithSchema(createOrgSchema, req.body);
  const org = await orgService.createOrganization(req.authUser!.id, input);
  res.status(201).json({ data: org });
}

export async function listOrgsHandler(req: Request, res: Response): Promise<void> {
  const orgs = await orgService.listUserOrganizations(req.authUser!.id);
  res.status(200).json({ data: orgs });
}

export async function getOrgHandler(req: Request, res: Response): Promise<void> {
  const org = await orgService.getOrganization(
    req.orgContext!.organizationId,
    req.orgContext!.role,
  );
  res.status(200).json({ data: org });
}

export async function updateOrgHandler(req: Request, res: Response): Promise<void> {
  const input = parseWithSchema(updateOrgSchema, req.body);
  const org = await orgService.updateOrganization(
    req.orgContext!.organizationId,
    req.authUser!.id,
    input,
  );
  res.status(200).json({ data: org });
}
