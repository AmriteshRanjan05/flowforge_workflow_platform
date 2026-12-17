import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../src/config/prisma.js";
import { registerUserAgent, resetDatabase } from "../helpers/testDb.js";

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Workflows, State Transitions, Collaboration, Pagination & Dashboard", () => {
  it("validates templates, enforces stage transitions & roles, and computes real MySQL dashboard metrics", async () => {
    const { agent: ownerAgent, res: ownerReg } = await registerUserAgent({
      email: "lead@ops.test",
      name: "Lead Owner",
    });
    const { agent: memberAgent, res: memberReg } = await registerUserAgent({
      email: "dev@ops.test",
      name: "Dev Member",
    });
    const ownerUserId = ownerReg.body.data.user.id as string;
    const memberUserId = memberReg.body.data.user.id as string;

    const orgRes = await ownerAgent.post("/api/v1/orgs").send({ name: "Core Engineering" });
    const orgId = orgRes.body.data.id as string;

    // Add member via invitation
    const invRes = await ownerAgent
      .post(`/api/v1/orgs/${orgId}/invitations`)
      .send({ email: "dev@ops.test", role: "MEMBER" });
    await memberAgent.post(`/api/v1/invitations/${invRes.body.data.inviteToken}/accept`);

    // Invalid workflow graph (no initial stage) rejected
    const badWf = await ownerAgent.post(`/api/v1/orgs/${orgId}/workflows`).send({
      name: "Broken Flow",
      stages: [
        { name: "Start", position: 1, isInitial: false, isTerminal: false },
        { name: "End", position: 2, isInitial: false, isTerminal: true },
      ],
      transitions: [{ fromStageName: "Start", toStageName: "End" }],
    });
    expect(badWf.status).toBe(400);

    // Create DRAFT template
    const draftWfRes = await ownerAgent.post(`/api/v1/orgs/${orgId}/workflows`).send({
      name: "IT Support Triage",
      description: "Three-stage incident triage",
      status: "DRAFT",
      stages: [
        { name: "Triage", position: 1, isInitial: true, isTerminal: false },
        { name: "In Progress", position: 2, isInitial: false, isTerminal: false },
        { name: "Resolved", position: 3, isInitial: false, isTerminal: true },
      ],
      transitions: [
        {
          fromStageName: "Triage",
          toStageName: "In Progress",
          allowedRoles: ["OWNER", "ADMIN", "MEMBER"],
        },
        { fromStageName: "In Progress", toStageName: "Resolved", allowedRoles: ["OWNER", "ADMIN"] },
      ],
    });
    expect(draftWfRes.status).toBe(201);
    const workflowId = draftWfRes.body.data.id as string;
    const stages = draftWfRes.body.data.stages as Array<{ id: string; name: string }>;
    const inProgressStageId = stages.find((s) => s.name === "In Progress")!.id;
    const resolvedStageId = stages.find((s) => s.name === "Resolved")!.id;

    // Cannot create instance from DRAFT template
    const draftInstRes = await ownerAgent.post(`/api/v1/orgs/${orgId}/instances`).send({
      templateId: workflowId,
      title: "Should Fail",
    });
    expect(draftInstRes.status).toBe(409);
    expect(draftInstRes.body.error.code).toBe("TEMPLATE_NOT_ACTIVE");

    // Activate template
    const activateRes = await ownerAgent
      .patch(`/api/v1/orgs/${orgId}/workflows/${workflowId}/status`)
      .send({ status: "ACTIVE" });
    expect(activateRes.status).toBe(200);
    expect(activateRes.body.data.status).toBe("ACTIVE");

    // Create 3 instances: 1 overdue assigned to member, 1 upcoming, 1 to complete
    const pastIso = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
    const futureIso = new Date(Date.now() + 48 * 3600 * 1000).toISOString();

    const inst1Res = await ownerAgent.post(`/api/v1/orgs/${orgId}/instances`).send({
      templateId: workflowId,
      title: "Database Connection Pool Saturation",
      priority: "URGENT",
      dueAt: pastIso,
      assigneeId: memberUserId,
    });
    expect(inst1Res.status).toBe(201);
    const inst1Id = inst1Res.body.data.id as string;

    await ownerAgent.post(`/api/v1/orgs/${orgId}/instances`).send({
      templateId: workflowId,
      title: "SSO Metadata Renewal",
      priority: "MEDIUM",
      dueAt: futureIso,
      assigneeId: ownerUserId,
    });

    const inst3Res = await ownerAgent.post(`/api/v1/orgs/${orgId}/instances`).send({
      templateId: workflowId,
      title: "VPN Gateway Patch",
      priority: "HIGH",
    });
    const inst3Id = inst3Res.body.data.id as string;

    // Template cannot replace stages once instances exist
    const replaceInUse = await ownerAgent
      .patch(`/api/v1/orgs/${orgId}/workflows/${workflowId}`)
      .send({
        stages: [
          { name: "NewA", position: 1, isInitial: true, isTerminal: false },
          { name: "NewB", position: 2, isInitial: false, isTerminal: true },
        ],
        transitions: [{ fromStageName: "NewA", toStageName: "NewB" }],
      });
    expect(replaceInUse.status).toBe(409);
    expect(replaceInUse.body.error.code).toBe("TEMPLATE_IN_USE");

    // Member receives assignment notification
    const notifRes = await memberAgent.get(`/api/v1/orgs/${orgId}/notifications?unreadOnly=true`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.meta.unreadCount).toBe(1);

    // Invalid jump Triage -> Resolved rejected
    const invalidJump = await memberAgent
      .post(`/api/v1/orgs/${orgId}/instances/${inst1Id}/transition`)
      .send({ toStageId: resolvedStageId });
    expect(invalidJump.status).toBe(409);
    expect(invalidJump.body.error.code).toBe("INVALID_TRANSITION");

    // Valid Member transition Triage -> In Progress
    const validStep1 = await memberAgent
      .post(`/api/v1/orgs/${orgId}/instances/${inst1Id}/transition`)
      .send({ toStageId: inProgressStageId, note: "Investigating MySQL pool" });
    expect(validStep1.status).toBe(200);
    expect(validStep1.body.data.currentStage.name).toBe("In Progress");
    expect(validStep1.body.data.completedAt).toBeNull();

    // Disallowed Member transition In Progress -> Resolved (OWNER/ADMIN only)
    const memberResolve = await memberAgent
      .post(`/api/v1/orgs/${orgId}/instances/${inst1Id}/transition`)
      .send({ toStageId: resolvedStageId });
    expect(memberResolve.status).toBe(403);

    // Owner completes inst3 (Triage -> In Progress -> Resolved)
    await ownerAgent
      .post(`/api/v1/orgs/${orgId}/instances/${inst3Id}/transition`)
      .send({ toStageId: inProgressStageId });
    const completeRes = await ownerAgent
      .post(`/api/v1/orgs/${orgId}/instances/${inst3Id}/transition`)
      .send({ toStageId: resolvedStageId });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.completedAt).not.toBeNull();

    // Comment on inst1
    const commentRes = await memberAgent
      .post(`/api/v1/orgs/${orgId}/instances/${inst1Id}/comments`)
      .send({ body: "Increased connection pool limit to 20." });
    expect(commentRes.status).toBe(201);

    const commentsList = await ownerAgent.get(
      `/api/v1/orgs/${orgId}/instances/${inst1Id}/comments`,
    );
    expect(commentsList.status).toBe(200);
    expect(commentsList.body.data).toHaveLength(1);

    // Pagination & filtering
    const page1 = await ownerAgent.get(`/api/v1/orgs/${orgId}/instances?page=1&limit=2`);
    expect(page1.status).toBe(200);
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.meta).toMatchObject({ page: 1, limit: 2, total: 3, totalPages: 2 });

    const overdueFilter = await ownerAgent.get(`/api/v1/orgs/${orgId}/instances?overdue=true`);
    expect(overdueFilter.status).toBe(200);
    expect(overdueFilter.body.data).toHaveLength(1);
    expect(overdueFilter.body.data[0].id).toBe(inst1Id);

    const searchFilter = await ownerAgent.get(`/api/v1/orgs/${orgId}/instances?search=SSO`);
    expect(searchFilter.status).toBe(200);
    expect(searchFilter.body.data).toHaveLength(1);

    // Dashboard metrics reflect real MySQL data
    const dashRes = await ownerAgent.get(`/api/v1/orgs/${orgId}/dashboard`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.metrics).toEqual({
      totalInstances: 3,
      pendingCount: 2,
      completedCount: 1,
      overdueCount: 1,
      activeTemplatesCount: 1,
      membersCount: 2,
    });
    expect(dashRes.body.data.recentActivity.length).toBeGreaterThan(0);

    // Activity history paginated
    const actRes = await ownerAgent.get(`/api/v1/orgs/${orgId}/activity?page=1&limit=5`);
    expect(actRes.status).toBe(200);
    expect(actRes.body.data.length).toBe(5);
    expect(actRes.body.meta.total).toBeGreaterThanOrEqual(5);
  });
});
