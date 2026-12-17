import { prisma } from "../../config/prisma.js";

export async function findUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      passwordHash: true,
      createdAt: true,
    },
  });
}

export async function createUser(data: { email: string; name: string; passwordHash: string }) {
  return prisma.user.create({
    data,
    select: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
    },
  });
}

export async function createSession(data: { userId: string; tokenHash: string; expiresAt: Date }) {
  return prisma.session.create({
    data,
    select: {
      id: true,
      expiresAt: true,
    },
  });
}

export async function deleteSessionById(sessionId: string): Promise<void> {
  await prisma.session.deleteMany({
    where: { id: sessionId },
  });
}

export async function findUserOrganizations(userId: string) {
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
        },
      },
    },
  });

  return memberships.map((m) => ({
    id: m.organization.id,
    name: m.organization.name,
    slug: m.organization.slug,
    role: m.role,
    membershipId: m.id,
    createdAt: m.organization.createdAt,
  }));
}
