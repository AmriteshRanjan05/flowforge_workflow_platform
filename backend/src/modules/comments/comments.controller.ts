import type { Request, Response } from "express";
import { parseWithSchema } from "../../utils/validation.js";
import {
  createCommentSchema,
  instanceIdParamSchema,
  listCommentsQuerySchema,
} from "./comments.schemas.js";
import * as commentsService from "./comments.service.js";

export async function listCommentsHandler(req: Request, res: Response): Promise<void> {
  const instanceId = parseWithSchema(instanceIdParamSchema, req.params.instanceId);
  const query = parseWithSchema(listCommentsQuerySchema, req.query);
  const { items, meta } = await commentsService.listInstanceComments(
    req.orgContext!.organizationId,
    instanceId,
    query,
  );
  res.status(200).json({ data: items, meta });
}

export async function createCommentHandler(req: Request, res: Response): Promise<void> {
  const instanceId = parseWithSchema(instanceIdParamSchema, req.params.instanceId);
  const input = parseWithSchema(createCommentSchema, req.body);
  const created = await commentsService.addInstanceComment(
    req.orgContext!.organizationId,
    instanceId,
    req.authUser!.id,
    input,
  );
  res.status(201).json({ data: created });
}
