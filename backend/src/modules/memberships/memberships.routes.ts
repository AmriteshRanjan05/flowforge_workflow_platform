import { Router, type RequestHandler } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { createAuthRateLimiters } from "../../middleware/rateLimit.js";
import { requireOrgMembership, requireOrgRole } from "../../middleware/tenant.js";
import {
  acceptInvitationHandler,
  createInvitationHandler,
  listInvitationsHandler,
  listMembersHandler,
  removeMemberHandler,
  revokeInvitationHandler,
  updateMemberRoleHandler,
} from "./memberships.controller.js";

export const orgMembershipsRouter = Router({ mergeParams: true });

orgMembershipsRouter.use(requireAuth, requireOrgMembership);

orgMembershipsRouter.get("/members", listMembersHandler);
orgMembershipsRouter.patch(
  "/members/:membershipId",
  requireOrgRole("OWNER"),
  updateMemberRoleHandler,
);
orgMembershipsRouter.delete(
  "/members/:membershipId",
  requireOrgRole("OWNER", "ADMIN"),
  removeMemberHandler,
);

orgMembershipsRouter.get("/invitations", requireOrgRole("OWNER", "ADMIN"), listInvitationsHandler);
orgMembershipsRouter.post(
  "/invitations",
  requireOrgRole("OWNER", "ADMIN"),
  createInvitationHandler,
);
orgMembershipsRouter.delete(
  "/invitations/:invitationId",
  requireOrgRole("OWNER", "ADMIN"),
  revokeInvitationHandler,
);

export function createInvitationsAcceptRouter(inviteAcceptLimiter?: RequestHandler) {
  const router = Router();
  const limiter = inviteAcceptLimiter ?? createAuthRateLimiters().inviteAcceptLimiter;
  router.post("/:token/accept", limiter, requireAuth, acceptInvitationHandler);
  return router;
}

export const invitationsAcceptRouter = createInvitationsAcceptRouter();
