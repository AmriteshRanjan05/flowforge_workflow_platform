import { Router, type RequestHandler } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { createAuthRateLimiters, type AppRateLimiters } from "../../middleware/rateLimit.js";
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

export function createOrgMembershipsRouter(limiters: AppRateLimiters = createAuthRateLimiters()) {
  const router = Router({ mergeParams: true });

  router.use(requireAuth, requireOrgMembership);

  router.get("/members", limiters.orgReadLimiter, listMembersHandler);
  router.patch(
    "/members/:membershipId",
    requireOrgRole("OWNER"),
    limiters.orgWriteLimiter,
    limiters.orgTenantWriteLimiter,
    updateMemberRoleHandler,
  );
  router.delete(
    "/members/:membershipId",
    requireOrgRole("OWNER", "ADMIN"),
    limiters.orgWriteLimiter,
    limiters.orgTenantWriteLimiter,
    removeMemberHandler,
  );

  router.get(
    "/invitations",
    requireOrgRole("OWNER", "ADMIN"),
    limiters.orgReadLimiter,
    listInvitationsHandler,
  );
  router.post(
    "/invitations",
    requireOrgRole("OWNER", "ADMIN"),
    limiters.orgWriteLimiter,
    limiters.orgTenantWriteLimiter,
    createInvitationHandler,
  );
  router.delete(
    "/invitations/:invitationId",
    requireOrgRole("OWNER", "ADMIN"),
    limiters.orgWriteLimiter,
    limiters.orgTenantWriteLimiter,
    revokeInvitationHandler,
  );

  return router;
}

export const orgMembershipsRouter = createOrgMembershipsRouter();

export function createInvitationsAcceptRouter(inviteAcceptLimiter?: RequestHandler) {
  const router = Router();
  const limiter = inviteAcceptLimiter ?? createAuthRateLimiters().inviteAcceptLimiter;
  router.post("/:token/accept", limiter, requireAuth, acceptInvitationHandler);
  return router;
}

export const invitationsAcceptRouter = createInvitationsAcceptRouter();
