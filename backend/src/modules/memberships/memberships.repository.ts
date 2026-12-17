import { prisma } from "../../config/prisma.js";
import type { OrgRole } from "../../generated/prisma/enums.js";

export async function listMembers(params: {
  organizationId: string;
  page: number;
  limit: number;
  search?: string;
  role?: OrgRole;
}) {
  const where = {
    organizationId: params.organizationId,
    ...(params.role ? { role: params.role } : {}),
    ...(params.search
      ? {
          user: {
            OR: [{ name: { contains: params.search } }, { email: { contains: params.search } }],
          },
        }
      : {}),
  };

  const [total, items] = await prisma.$transaction([
    prisma.membership.count({ where }),
    prisma.membership.findMany({
      where,
      skip: (params.page - 1) * params.limit,
      take: params.limit,
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    }),
  ]);

  return {
    total,
    items: items.map((m) => ({
      id: m.id,
      userId: m.userId,
      name: m.user.name,
      email: m.user.email,
      role: m.role,
      createdAt: m.createdAt,
    })),
  };
}

export async function findMembershipByOrgAndEmail(organizationId: string, email: string) {
  return prisma.membership.findFirst({
    where: {
      organizationId,
      user: { email },
    },
    select: { id: true },
  });
}

export async function findPendingInvitationByEmail(organizationId: string, email: string) {
  return prisma.invitation.findFirst({
    where: {
      organizationId,
      email,
      status: "PENDING",
      expiresAt: { gt: new Date() },
    },
    select: { id: true },
  });
}

export async function createInvitationRecord(data: {
  organizationId: string;
  email: string;
  role: OrgRole;
  tokenHash: string;
  invitedById: string;
  expiresAt: Date;
}) {
  return prisma.$transaction(async (tx) => {
    const invitation = await tx.invitation.create({
      data,
      select: {
        id: true,
        organizationId: true,
        email: true,
        role: true,
        status: true,
        expiresAt: true,
        createdAt: true,
      },
    });

    await tx.activityEvent.create({
      data: {
        organizationId: data.organizationId,
        actorId: data.invitedById,
        eventType: "MEMBER_INVITED",
        metadata: { email: data.email, role: data.role },
      },
    });

    return invitation;
  });
}

export async function listInvitations(organizationId: string) {
  return prisma.invitation.findMany({
    where: { organizationId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
      expiresAt: true,
      createdAt: true,
      invitedBy: {
        select: { id: true, name: true, email: true },
      },
    },
  });
}

export async function revokeInvitation(organizationId: string, invitationId: string) {
  const existing = await prisma.invitation.findFirst({
    where: { id: invitationId, organizationId },
    select: { id: true, status: true },
  });
  if (!existing) return null;

  return prisma.invitation.update({
    where: { id: existing.id },
    data: { status: "REVOKED" },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
      expiresAt: true,
    },
  });
}

export async function findInvitationByTokenHash(tokenHash: string) {
  return prisma.invitation.findUnique({
    where: { tokenHash },
    include: {
      organization: {
        select: { id: true, name: true, slug: true },
      },
    },
  });
}

export async function acceptInvitationAtomic(params: {
  invitationId: string;
  organizationId: string;
  userId: string;
  role: OrgRole;
  email: string;
}) {
  return prisma.$transaction(async (tx) => {
    const existingMembership = await tx.membership.findUnique({
      where: {
        organizationId_userId: {
          organizationId: params.organizationId,
          userId: params.userId,
        },
      },
    });

    if (existingMembership) {
      await tx.invitation.update({
        where: { id: params.invitationId },
        data: { status: "ACCEPTED" },
      });
      return existingMembership;
    }

    const membership = await tx.membership.create({
      data: {
        organizationId: params.organizationId,
        userId: params.userId,
        role: params.role,
      },
    });

    await tx.invitation.update({
      where: { id: params.invitationId },
      data: { status: "ACCEPTED" },
    });

    await tx.activityEvent.create({
      data: {
        organizationId: params.organizationId,
        actorId: params.userId,
        eventType: "MEMBER_JOINED",
        metadata: { email: params.email, role: params.role },
      },
    });

    return membership;
  });
}

export async function findMembershipInOrg(organizationId: string, membershipId: string) {
  return prisma.membership.findFirst({
    where: { id: membershipId, organizationId },
    include: {
      user: { select: { id: true, email: true, name: true } },
    },
  });
}

export async function countOwnersInOrg(organizationId: string): Promise<number> {
  return prisma.membership.count({
    where: { organizationId, role: "OWNER" },
  });
}

export async function updateMembershipRole(params: {
  organizationId: string;
  membershipId: string;
  actorId: string;
  role: OrgRole;
}) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.membership.update({
      where: {
        id_organizationId: { id: params.membershipId, organizationId: params.organizationId },
      },
      data: { role: params.role },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    await tx.activityEvent.create({
      data: {
        organizationId: params.organizationId,
        actorId: params.actorId,
        eventType: "MEMBER_ROLE_UPDATED",
        metadata: { targetUserId: updated.userId, role: params.role },
      },
    });

    return {
      id: updated.id,
      userId: updated.userId,
      name: updated.user.name,
      email: updated.user.email,
      role: updated.role,
      createdAt: updated.createdAt,
    };
  });
}

export async function removeMembership(params: {
  organizationId: string;
  membershipId: string;
  actorId: string;
  targetUserId: string;
}) {
  await prisma.$transaction(async (tx) => {
    await tx.membership.delete({
      where: {
        id_organizationId: { id: params.membershipId, organizationId: params.organizationId },
      },
    });

    await tx.activityEvent.create({
      data: {
        organizationId: params.organizationId,
        actorId: params.actorId,
        eventType: "MEMBER_REMOVED",
        metadata: { targetUserId: params.targetUserId },
      },
    });
  });
}
