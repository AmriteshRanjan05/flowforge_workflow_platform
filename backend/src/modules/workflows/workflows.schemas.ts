import { z } from "zod";
import { paginationQuerySchema } from "../../utils/pagination.js";

const orgRoleSchema = z.enum(["OWNER", "ADMIN", "MEMBER"]);

export const stageInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  position: z.coerce.number().int().min(1).max(100),
  isInitial: z.boolean().default(false),
  isTerminal: z.boolean().default(false),
});

export const transitionInputSchema = z.object({
  fromStageName: z.string().trim().min(1).max(100),
  toStageName: z.string().trim().min(1).max(100),
  allowedRoles: z.array(orgRoleSchema).min(1).default(["OWNER", "ADMIN", "MEMBER"]),
});

export const createWorkflowSchema = z.object({
  name: z.string().trim().min(2).max(140),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(["DRAFT", "ACTIVE"]).default("DRAFT"),
  stages: z.array(stageInputSchema).min(2, "Workflow must define at least 2 stages").max(30),
  transitions: z.array(transitionInputSchema).min(1, "Workflow must define at least 1 transition"),
});

export const updateWorkflowSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  stages: z.array(stageInputSchema).min(2).max(30).optional(),
  transitions: z.array(transitionInputSchema).min(1).optional(),
});

export const updateWorkflowStatusSchema = z.object({
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]),
});

export const listWorkflowsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional(),
  search: z.string().trim().max(120).optional(),
});

export const workflowIdParamSchema = z.string().uuid();

export type CreateWorkflowInput = z.infer<typeof createWorkflowSchema>;
export type UpdateWorkflowInput = z.infer<typeof updateWorkflowSchema>;
export type UpdateWorkflowStatusInput = z.infer<typeof updateWorkflowStatusSchema>;
export type ListWorkflowsQuery = z.infer<typeof listWorkflowsQuerySchema>;
