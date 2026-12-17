import { z } from "zod";
import { paginationQuerySchema } from "../../utils/pagination.js";

export const createInstanceSchema = z.object({
  templateId: z.string().uuid(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(4000).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  dueAt: z.string().datetime({ offset: true }).nullable().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
});

export const updateInstanceSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(4000).nullable().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  dueAt: z.string().datetime({ offset: true }).nullable().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
});

export const transitionInstanceSchema = z.object({
  toStageId: z.string().uuid(),
  note: z.string().trim().max(1000).optional(),
});

export const listInstancesQuerySchema = paginationQuerySchema.extend({
  templateId: z.string().uuid().optional(),
  stageId: z.string().uuid().optional(),
  assigneeId: z.string().uuid().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  completed: z.enum(["true", "false"]).optional(),
  overdue: z.enum(["true", "false"]).optional(),
  search: z.string().trim().max(120).optional(),
});

export const instanceIdParamSchema = z.string().uuid();

export type CreateInstanceInput = z.infer<typeof createInstanceSchema>;
export type UpdateInstanceInput = z.infer<typeof updateInstanceSchema>;
export type TransitionInstanceInput = z.infer<typeof transitionInstanceSchema>;
export type ListInstancesQuery = z.infer<typeof listInstancesQuerySchema>;
