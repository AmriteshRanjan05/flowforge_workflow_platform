import request from "supertest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/config/prisma.js";

export const app = createApp();

export async function resetDatabase(): Promise<void> {
  await prisma.$transaction([
    prisma.notification.deleteMany(),
    prisma.activityEvent.deleteMany(),
    prisma.comment.deleteMany(),
    prisma.workflowInstance.deleteMany(),
    prisma.stageTransition.deleteMany(),
    prisma.workflowStage.deleteMany(),
    prisma.workflowTemplate.deleteMany(),
    prisma.invitation.deleteMany(),
    prisma.membership.deleteMany(),
    prisma.organization.deleteMany(),
    prisma.session.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

export async function registerUserAgent(params: {
  email: string;
  name: string;
  password?: string;
}) {
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/auth/register").send({
    email: params.email,
    name: params.name,
    password: params.password ?? "StrongPass123!",
  });
  return { agent, res };
}
