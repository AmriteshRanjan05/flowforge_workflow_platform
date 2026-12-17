import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../src/config/prisma.js";
import { registerUserAgent, resetDatabase } from "../helpers/testDb.js";

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Database Constraints, Transaction Rollback & Edge Cases", () => {
  it("enforces unique template names per org, non-member assignee checks, invalid transitions, and last-owner deletion guards", async () => {
    const { agent: ownerAgent, res: ownerReg } = await registerUserAgent({
      email: "dbowner@ops.test",
      name: "DB Owner",
    });
    const { res: outsiderReg } = await registerUserAgent({
      email: "outsider@other.test",
      name: "Outsider User",
    });
    const ownerUserId = ownerReg.body.data.user.id as string;
    const outsiderUserId = outsiderReg.body.data.user.id as string;

    const orgRes = await ownerAgent.post("/api/v1/orgs").send({ name: "Constraint Org" });
    expect(orgRes.status).toBe(201);
    const orgId = orgRes.body.data.id as string;

    // 1. Unique workflow template name per organization -> 409 conflict
    const wfPayload = {
      name: "Release Checklist",
      status: "ACTIVE",
      stages: [
        { name: "Draft", position: 1, isInitial: true, isTerminal: false },
        { name: "Approved", position: 2, isInitial: false, isTerminal: true },
      ],
      transitions: [
        { fromStageName: "Draft", toStageName: "Approved", allowedRoles: ["OWNER", "ADMIN"] },
      ],
    };
    const wf1 = await ownerAgent.post(`/api/v1/orgs/${orgId}/workflows`).send(wfPayload);
    expect(wf1.status).toBe(201);
    const templateId = wf1.body.data.id as string;
    const stages = wf1.body.data.stages as Array<{ id: string; name: string }>;
    const draftStageId = stages.find((s) => s.name === "Draft")!.id;
    const approvedStageId = stages.find((s) => s.name === "Approved")!.id;

    const dupWf = await ownerAgent.post(`/api/v1/orgs/${orgId}/workflows`).send(wfPayload);
    expect(dupWf.status).toBe(409);

    // 2. Assigning non-member on instance creation fails cleanly with zero orphan instance/activity rows
    const badAssignRes = await ownerAgent.post(`/api/v1/orgs/${orgId}/instances`).send({
      templateId,
      title: "Orphan Check",
      assigneeId: outsiderUserId,
    });
    expect(badAssignRes.status).toBe(400);

    const instanceCountAfterFail = await prisma.workflowInstance.count({
      where: { organizationId: orgId },
    });
    const activityCountAfterFail = await prisma.activityEvent.count({
      where: { organizationId: orgId, eventType: "INSTANCE_CREATED" },
    });
    expect(instanceCountAfterFail).toBe(0);
    expect(activityCountAfterFail).toBe(0);

    // 3. Create valid instance and verify invalid transition (same stage / non-configured edge)
    // does not leave any STAGE_CHANGED activity row
    const okInst = await ownerAgent.post(`/api/v1/orgs/${orgId}/instances`).send({
      templateId,
      title: "Production Deploy",
      assigneeId: ownerUserId,
    });
    expect(okInst.status).toBe(201);
    const instanceId = okInst.body.data.id as string;

    const invalidSelfTransition = await ownerAgent
      .post(`/api/v1/orgs/${orgId}/instances/${instanceId}/transition`)
      .send({ toStageId: draftStageId });
    expect(invalidSelfTransition.status).toBe(409);

    // Complete transition Draft -> Approved, then verify backwards/terminal move fails cleanly
    const completeRes = await ownerAgent
      .post(`/api/v1/orgs/${orgId}/instances/${instanceId}/transition`)
      .send({ toStageId: approvedStageId });
    expect(completeRes.status).toBe(200);

    const backwardRes = await ownerAgent
      .post(`/api/v1/orgs/${orgId}/instances/${instanceId}/transition`)
      .send({ toStageId: draftStageId });
    expect(backwardRes.status).toBe(409);

    const stageChangeEvents = await prisma.activityEvent.count({
      where: { organizationId: orgId, instanceId, eventType: "INSTANCE_STAGE_CHANGED" },
    });
    expect(stageChangeEvents).toBe(1);

    // 4. Last-Owner deletion guard -> 409 LAST_OWNER
    const membersRes = await ownerAgent.get(`/api/v1/orgs/${orgId}/members`);
    const ownerMembershipId = membersRes.body.data[0].id as string;
    const deleteLastOwner = await ownerAgent.delete(
      `/api/v1/orgs/${orgId}/members/${ownerMembershipId}`,
    );
    expect(deleteLastOwner.status).toBe(409);
    expect(deleteLastOwner.body.error.code).toBe("LAST_OWNER");
  });
});
