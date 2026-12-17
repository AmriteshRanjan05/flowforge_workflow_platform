import { z } from "zod";
import { paginationQuerySchema } from "../../utils/pagination.js";

export const listNotificationsQuerySchema = paginationQuerySchema.extend({
  unreadOnly: z.enum(["true", "false"]).optional(),
});

export const notificationIdParamSchema = z.string().uuid();

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
