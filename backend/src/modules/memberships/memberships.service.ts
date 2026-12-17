import type { OrgRole } from "../../generated/prisma/enums.js";
import { AppError } from "../../utils/appError.js";
import { generateOpaqueToken, hashToken } from "../../utils/crypto.js";
import { buildPaginationMeta } from "../../utils/pagination.js";
import * as membersRepo from "./memberships.repository.js";
import type {
  CreateInvitationInput,
  ListMembersQuery,
  UpdateMemberRoleInput,
} from "./memberships.schemas.js";

export async function listOrgMembers(organizationId: string, query: ListMembersQuery) {
  const { total, items } = await membersRepo.listMembers({
    organizationId,
    page: query.page,
    limit: query.limit,
    search: query.search,
    role: query.role,
  });

  return {
    items,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

export async function inviteMember(
  organizationId: string,
  actorId: string,
  input: CreateInvitationInput,
) {
  const email = input.email.toLowerCase();

  const existingMember = await membersRepo.findMembershipByOrgAndEmail(organizationId, email);
  if (existingMember) {
    throw new AppError(409, "ALREADY_MEMBER", "User is already a member of this organization");
  }

  const pendingInvite = await membersRepo.findPendingInvitationByEmail(organizationId, email);
  if (pendingInvite) {
    throw new AppError(
      409,
      "INVITATION_PENDING",
      "A pending invitation already exists for this email",
    );
  }

  const inviteToken = generateOpaqueToken();
  const tokenHash = hashToken(inviteToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const invitation = await membersRepo.createInvitationRecord({
    organizationId,
    email,
    role: input.role,
    tokenHash,
    invitedById: actorId,
    expiresAt,
  });

  return {
    invitation,
    inviteToken,
  };
}

export async function listOrgInvitations(organizationId: string) {
  return membersRepo.listInvitations(organizationId);
}

export async function revokeOrgInvitation(organizationId: string, invitationId: string) {
  const revoked = await membersRepo.revokeInvitation(organizationId, invitationId);
  if (!revoked) {
    throw new AppError(404, "NOT_FOUND", "Invitation not found");
  }
  return revoked;
}

export async function acceptInvitation(token: string, user: { id: string; email: string }) {
  const tokenHash = hashToken(token);
  const invitation = await membersRepo.findInvitationByTokenHash(tokenHash);

  if (!invitation) {
    throw new AppError(404, "INVALID_INVITATION", "Invitation token not found");
  }

  if (invitation.status !== "PENDING") {
    throw new AppError(409, "INVITATION_UNAVAILABLE", "Invitation is no longer active");
  }

  if (invitation.expiresAt <= new Date()) {
    throw new AppError(410, "INVITATION_EXPIRED", "Invitation has expired");
  }

  if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
    throw new AppError(
      403,
      "EMAIL_MISMATCH",
      "This invitation was issued to a different email address",
    );
  }

  const membership = await membersRepo.acceptInvitationAtomic({
    invitationId: invitation.id,
    organizationId: invitation.organizationId,
    userId: user.id,
    role: invitation.role,
    email: user.email,
  });

  return {
    organization: invitation.organization,
    membership,
  };
}

export async function updateMemberRole(
  organizationId: string,
  membershipId: string,
  actorId: string,
  input: UpdateMemberRoleInput,
) {
  const target = await membersRepo.findMembershipInOrg(organizationId, membershipId);
  if (!target) {
    throw new AppError(404, "NOT_FOUND", "Membership not found");
  }

  if (target.role === "OWNER" && input.role !== "OWNER") {
    const ownerCount = await membersRepo.countOwnersInOrg(organizationId);
    if (ownerCount <= 1) {
      throw new AppError(409, "LAST_OWNER", "Organization must retain at least one Owner");
    }
  }

  return membersRepo.updateMembershipRole({
    organizationId,
    membershipId,
    actorId,
    role: input.role,
  });
}

export async function removeMember(
  organizationId: string,
  membershipId: string,
  actorId: string,
  actorRole: OrgRole,
) {
  const target = await membersRepo.findMembershipInOrg(organizationId, membershipId);
  if (!target) {
    throw new AppError(404, "NOT_FOUND", "Membership not found");
  }

  if (target.role === "OWNER" && actorRole !== "OWNER") {
    throw new AppError(403, "FORBIDDEN", "Only an Owner can remove another Owner");
  }

  if (target.role === "OWNER") {
    const ownerCount = await membersRepo.countOwnersInOrg(organizationId);
    if (ownerCount <= 1) {
      throw new AppError(409, "LAST_OWNER", "Cannot remove the last Owner from the organization");
    }
  }

  await membersRepo.removeMembership({
    organizationId,
    membershipId,
    actorId,
    targetUserId: target.userId,
  });
}
