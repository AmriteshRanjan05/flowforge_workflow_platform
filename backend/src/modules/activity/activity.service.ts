import { buildPaginationMeta } from "../../utils/pagination.js";
import * as activityRepo from "./activity.repository.js";
import type { ListActivityQuery } from "./activity.schemas.js";

export async function listOrgActivity(organizationId: string, query: ListActivityQuery) {
  const { total, items } = await activityRepo.listActivity({
    organizationId,
    page: query.page,
    limit: query.limit,
    instanceId: query.instanceId,
    eventType: query.eventType,
  });

  return {
    items,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}
