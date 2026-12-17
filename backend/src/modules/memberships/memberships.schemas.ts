import { z } from "zod";
import { paginationQuerySchema } from "../../utils/pagination.js";

export const listMembersQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  role: z.enum(["OWNER", "ADMIN", "MEMBER"]).optional(),
});

export const createInvitationSchema = z.object({
  email: z.string().trim().email().max(255),
  role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(["OWNER", "ADMIN", "MEMBER"]),
});

export const uuidParamSchema = z.string().uuid();

export type ListMembersQuery = z.infer<typeof listMembersQuerySchema>;
export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;
