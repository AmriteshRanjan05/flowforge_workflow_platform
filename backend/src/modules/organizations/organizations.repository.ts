import { prisma } from "../../config/prisma.js";

export async function findOrgBySlug(slug: string) {
  return prisma.organization.findUnique({
    where: { slug },
    select: { id: true, slug: true },
  });
}

export async function createOrgWithOwner(data: { name: string; slug: string; userId: string }) {
  return prisma.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: {
        name: data.name,
        slug: data.slug,
        createdById: data.userId,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const membership = await tx.membership.create({
      data: {
        organizationId: org.id,
        userId: data.userId,
        role: "OWNER",
      },
      select: {
        id: true,
        role: true,
      },
    });

    await tx.activityEvent.create({
      data: {
        organizationId: org.id,
        actorId: data.userId,
        eventType: "ORG_CREATED",
        metadata: { name: org.name, slug: org.slug },
      },
    });

    return {
      ...org,
      role: membership.role,
      membershipId: membership.id,
    };
  });
}

export async function findUserOrgs(userId: string) {
  const memberships = await prisma.membership.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: {
      organization: {
        select: {
          id: true,
          name: true,
          slug: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });

  return memberships.map((m) => ({
    ...m.organization,
    role: m.role,
    membershipId: m.id,
  }));
}

export async function findOrgById(organizationId: string) {
  return prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      id: true,
      name: true,
      slug: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export async function updateOrgName(data: {
  organizationId: string;
  actorId: string;
  name: string;
}) {
  return prisma.$transaction(async (tx) => {
    const org = await tx.organization.update({
      where: { id: data.organizationId },
      data: { name: data.name },
      select: {
        id: true,
        name: true,
        slug: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await tx.activityEvent.create({
      data: {
        organizationId: data.organizationId,
        actorId: data.actorId,
        eventType: "ORG_UPDATED",
        metadata: { name: org.name },
      },
    });

    return org;
  });
}
