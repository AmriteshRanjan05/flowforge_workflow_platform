import { z } from "zod";
import { paginationQuerySchema } from "../../utils/pagination.js";

export const listActivityQuerySchema = paginationQuerySchema.extend({
  instanceId: z.string().uuid().optional(),
  eventType: z.string().trim().max(80).optional(),
});

export type ListActivityQuery = z.infer<typeof listActivityQuerySchema>;
