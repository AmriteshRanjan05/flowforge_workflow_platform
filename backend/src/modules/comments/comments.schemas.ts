import { z } from "zod";
import { paginationQuerySchema } from "../../utils/pagination.js";

export const createCommentSchema = z.object({
  body: z.string().trim().min(1, "Comment cannot be empty").max(4000),
});

export const listCommentsQuerySchema = paginationQuerySchema;
export const instanceIdParamSchema = z.string().uuid();

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type ListCommentsQuery = z.infer<typeof listCommentsQuerySchema>;
