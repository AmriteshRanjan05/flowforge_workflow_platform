import "dotenv/config";
import { prisma } from "../src/config/prisma.js";
import { hashPassword } from "../src/utils/crypto.js";

async function seed() {
  const isProd = process.env.NODE_ENV === "production";
  if (isProd && process.env.ALLOW_DEMO_SEED !== "true") {
    throw new Error(
      "Refusing to seed default demo credentials in production without ALLOW_DEMO_SEED=true",
    );
  }

  const explicitPassword = process.env.SEED_DEMO_PASSWORD?.trim();
  if (isProd && (!explicitPassword || explicitPassword.length < 12)) {
    throw new Error(
      "SEED_DEMO_PASSWORD (>= 12 chars) must be explicitly set when seeding in production",
    );
  }

  const demoPassword = explicitPassword || "ChangeMe-123!";
  const passwordHash = await hashPassword(demoPassword);

  const owner = await prisma.user.upsert({
    where: { email: "owner@acme.dev" },
    update: { name: "Amritesh Owner" },
    create: {
      email: "owner@acme.dev",
      name: "Amritesh Owner",
      passwordHash,
    },
  });

  const admin = await prisma.user.upsert({
    where: { email: "admin@acme.dev" },
    update: { name: "Priya Admin" },
    create: {
      email: "admin@acme.dev",
      name: "Priya Admin",
      passwordHash,
    },
  });

  const member = await prisma.user.upsert({
    where: { email: "member@acme.dev" },
    update: { name: "Rohan Member" },
    create: {
      email: "member@acme.dev",
      name: "Rohan Member",
      passwordHash,
    },
  });

  const northstarOwner = await prisma.user.upsert({
    where: { email: "dean@northstar.edu" },
    update: { name: "Dr. Meera Nair" },
    create: {
      email: "dean@northstar.edu",
      name: "Dr. Meera Nair",
      passwordHash,
    },
  });

  const acme = await prisma.organization.upsert({
    where: { slug: "acme-operations" },
    update: { name: "Acme Operations" },
    create: {
      name: "Acme Operations",
      slug: "acme-operations",
      createdById: owner.id,
    },
  });

  const northstar = await prisma.organization.upsert({
    where: { slug: "northstar-university" },
    update: { name: "Northstar University" },
    create: {
      name: "Northstar University",
      slug: "northstar-university",
      createdById: northstarOwner.id,
    },
  });

  await prisma.membership.upsert({
    where: { organizationId_userId: { organizationId: acme.id, userId: owner.id } },
    update: { role: "OWNER" },
    create: { organizationId: acme.id, userId: owner.id, role: "OWNER" },
  });

  await prisma.membership.upsert({
    where: { organizationId_userId: { organizationId: acme.id, userId: admin.id } },
    update: { role: "ADMIN" },
    create: { organizationId: acme.id, userId: admin.id, role: "ADMIN" },
  });

  await prisma.membership.upsert({
    where: { organizationId_userId: { organizationId: acme.id, userId: member.id } },
    update: { role: "MEMBER" },
    create: { organizationId: acme.id, userId: member.id, role: "MEMBER" },
  });

  await prisma.membership.upsert({
    where: { organizationId_userId: { organizationId: northstar.id, userId: northstarOwner.id } },
    update: { role: "OWNER" },
    create: { organizationId: northstar.id, userId: northstarOwner.id, role: "OWNER" },
  });

  const existingOnboarding = await prisma.workflowTemplate.findUnique({
    where: { organizationId_name: { organizationId: acme.id, name: "Employee Onboarding" } },
  });

  if (!existingOnboarding) {
    await prisma.$transaction(async (tx) => {
      const template = await tx.workflowTemplate.create({
        data: {
          organizationId: acme.id,
          name: "Employee Onboarding",
          description:
            "Standard cross-team onboarding workflow from HR intake to active day-1 readiness.",
          status: "ACTIVE",
          createdById: admin.id,
        },
      });

      const hrStage = await tx.workflowStage.create({
        data: {
          organizationId: acme.id,
          templateId: template.id,
          name: "HR Intake",
          position: 1,
          isInitial: true,
          isTerminal: false,
        },
      });
      const itStage = await tx.workflowStage.create({
        data: {
          organizationId: acme.id,
          templateId: template.id,
          name: "IT Provisioning",
          position: 2,
          isInitial: false,
          isTerminal: false,
        },
      });
      const managerStage = await tx.workflowStage.create({
        data: {
          organizationId: acme.id,
          templateId: template.id,
          name: "Manager Sign-off",
          position: 3,
          isInitial: false,
          isTerminal: false,
        },
      });
      const doneStage = await tx.workflowStage.create({
        data: {
          organizationId: acme.id,
          templateId: template.id,
          name: "Completed",
          position: 4,
          isInitial: false,
          isTerminal: true,
        },
      });

      await tx.stageTransition.createMany({
        data: [
          {
            organizationId: acme.id,
            templateId: template.id,
            fromStageId: hrStage.id,
            toStageId: itStage.id,
            allowedRoles: ["OWNER", "ADMIN", "MEMBER"],
          },
          {
            organizationId: acme.id,
            templateId: template.id,
            fromStageId: itStage.id,
            toStageId: managerStage.id,
            allowedRoles: ["OWNER", "ADMIN", "MEMBER"],
          },
          {
            organizationId: acme.id,
            templateId: template.id,
            fromStageId: managerStage.id,
            toStageId: doneStage.id,
            allowedRoles: ["OWNER", "ADMIN"],
          },
        ],
      });

      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      const inst1 = await tx.workflowInstance.create({
        data: {
          organizationId: acme.id,
          templateId: template.id,
          currentStageId: itStage.id,
          title: "Onboard Backend Intern — Kavya Sharma",
          description: "Provision GitHub org access, VPN, and development workstation.",
          priority: "HIGH",
          dueAt: yesterday,
          assigneeId: member.id,
          createdById: admin.id,
        },
      });

      await tx.workflowInstance.create({
        data: {
          organizationId: acme.id,
          templateId: template.id,
          currentStageId: doneStage.id,
          title: "Onboard Platform Engineer — Arjun Patel",
          description: "All onboarding gates verified.",
          priority: "MEDIUM",
          dueAt: nextWeek,
          assigneeId: admin.id,
          createdById: owner.id,
          completedAt: new Date(),
        },
      });

      await tx.comment.create({
        data: {
          organizationId: acme.id,
          instanceId: inst1.id,
          authorId: admin.id,
          body: "Laptop shipped; please complete SSO setup before Friday.",
        },
      });

      await tx.activityEvent.create({
        data: {
          organizationId: acme.id,
          instanceId: inst1.id,
          actorId: admin.id,
          eventType: "INSTANCE_CREATED",
          metadata: { title: inst1.title, stage: "IT Provisioning" },
        },
      });

      await tx.notification.create({
        data: {
          organizationId: acme.id,
          userId: member.id,
          instanceId: inst1.id,
          title: "New workflow assigned",
          message: `You were assigned "${inst1.title}".`,
        },
      });
    });
  }

  const existingGrant = await prisma.workflowTemplate.findUnique({
    where: {
      organizationId_name: { organizationId: northstar.id, name: "Research Grant Approval" },
    },
  });

  if (!existingGrant) {
    await prisma.$transaction(async (tx) => {
      const template = await tx.workflowTemplate.create({
        data: {
          organizationId: northstar.id,
          name: "Research Grant Approval",
          description: "Faculty research budget approval workflow.",
          status: "ACTIVE",
          createdById: northstarOwner.id,
        },
      });

      const submitted = await tx.workflowStage.create({
        data: {
          organizationId: northstar.id,
          templateId: template.id,
          name: "Submitted",
          position: 1,
          isInitial: true,
          isTerminal: false,
        },
      });
      const approved = await tx.workflowStage.create({
        data: {
          organizationId: northstar.id,
          templateId: template.id,
          name: "Approved",
          position: 2,
          isInitial: false,
          isTerminal: true,
        },
      });

      await tx.stageTransition.create({
        data: {
          organizationId: northstar.id,
          templateId: template.id,
          fromStageId: submitted.id,
          toStageId: approved.id,
          allowedRoles: ["OWNER", "ADMIN"],
        },
      });

      await tx.workflowInstance.create({
        data: {
          organizationId: northstar.id,
          templateId: template.id,
          currentStageId: submitted.id,
          title: "Distributed Systems Lab Cluster Upgrade",
          priority: "URGENT",
          assigneeId: northstarOwner.id,
          createdById: northstarOwner.id,
        },
      });
    });
  }

  console.log("FlowForge seed completed cleanly.");
}

seed()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
