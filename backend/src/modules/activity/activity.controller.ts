import type { Request, Response } from "express";
import { parseWithSchema } from "../../utils/validation.js";
import { listActivityQuerySchema } from "./activity.schemas.js";
import * as activityService from "./activity.service.js";

export async function listActivityHandler(req: Request, res: Response): Promise<void> {
  const query = parseWithSchema(listActivityQuerySchema, req.query);
  const { items, meta } = await activityService.listOrgActivity(
    req.orgContext!.organizationId,
    query,
  );
  res.status(200).json({ data: items, meta });
}
