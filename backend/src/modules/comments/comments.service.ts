import { AppError } from "../../utils/appError.js";
import { buildPaginationMeta } from "../../utils/pagination.js";
import * as commentsRepo from "./comments.repository.js";
import type { CreateCommentInput, ListCommentsQuery } from "./comments.schemas.js";

export async function listInstanceComments(
  organizationId: string,
  instanceId: string,
  query: ListCommentsQuery,
) {
  const instance = await commentsRepo.findInstanceInOrg(organizationId, instanceId);
  if (!instance) {
    throw new AppError(404, "NOT_FOUND", "Workflow instance not found");
  }

  const { total, items } = await commentsRepo.listComments({
    organizationId,
    instanceId,
    page: query.page,
    limit: query.limit,
  });

  return {
    items,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

export async function addInstanceComment(
  organizationId: string,
  instanceId: string,
  authorId: string,
  input: CreateCommentInput,
) {
  const instance = await commentsRepo.findInstanceInOrg(organizationId, instanceId);
  if (!instance) {
    throw new AppError(404, "NOT_FOUND", "Workflow instance not found");
  }

  const notifyUserId =
    instance.assigneeId && instance.assigneeId !== authorId
      ? instance.assigneeId
      : instance.createdById !== authorId
        ? instance.createdById
        : null;

  return commentsRepo.createCommentAtomic({
    organizationId,
    instanceId,
    instanceTitle: instance.title,
    authorId,
    body: input.body,
    notifyUserId,
  });
}
