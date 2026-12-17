import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../src/config/prisma.js";
import { registerUserAgent, resetDatabase } from "../helpers/testDb.js";

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Cross-Tenant Isolation Security", () => {
  it("blocks every cross-organization access vector and mixed-ID IDOR attempt", async () => {
    const { agent: orgAAgent } = await registerUserAgent({
      email: "owner-a@tenant-a.test",
      name: "Tenant A Owner",
    });
    const { agent: orgBAgent } = await registerUserAgent({
      email: "owner-b@tenant-b.test",
      name: "Tenant B Owner",
    });

    const orgARes = await orgAAgent.post("/api/v1/orgs").send({ name: "Tenant Alpha" });
    const orgBRes = await orgBAgent.post("/api/v1/orgs").send({ name: "Tenant Beta" });
    const orgAId = orgARes.body.data.id as string;
    const orgBId = orgBRes.body.data.id as string;

    // Tenant B creates an active workflow template, an instance, and a comment
    const wfBRes = await orgBAgent.post(`/api/v1/orgs/${orgBId}/workflows`).send({
      name: "Beta Secret Workflow",
      status: "ACTIVE",
      stages: [
        { name: "Intake", position: 1, isInitial: true, isTerminal: false },
        { name: "Done", position: 2, isInitial: false, isTerminal: true },
      ],
      transitions: [
        { fromStageName: "Intake", toStageName: "Done", allowedRoles: ["OWNER", "ADMIN"] },
      ],
    });
    expect(wfBRes.status).toBe(201);
    const wfBId = wfBRes.body.data.id as string;
    const wfBDoneStageId = wfBRes.body.data.stages.find((s: { name: string }) => s.name === "Done")
      .id as string;

    const instBRes = await orgBAgent.post(`/api/v1/orgs/${orgBId}/instances`).send({
      templateId: wfBId,
      title: "Confidential Beta Incident",
      priority: "URGENT",
    });
    expect(instBRes.status).toBe(201);
    const instBId = instBRes.body.data.id as string;

    const commentBRes = await orgBAgent
      .post(`/api/v1/orgs/${orgBId}/instances/${instBId}/comments`)
      .send({ body: "Private Beta Note" });
    expect(commentBRes.status).toBe(201);

    // 1. Direct access to Org B routes by Org A user must return 403
    const directChecks = await Promise.all([
      orgAAgent.get(`/api/v1/orgs/${orgBId}`),
      orgAAgent.get(`/api/v1/orgs/${orgBId}/members`),
      orgAAgent.get(`/api/v1/orgs/${orgBId}/workflows`),
      orgAAgent.get(`/api/v1/orgs/${orgBId}/workflows/${wfBId}`),
      orgAAgent.get(`/api/v1/orgs/${orgBId}/instances`),
      orgAAgent.get(`/api/v1/orgs/${orgBId}/instances/${instBId}`),
      orgAAgent.post(`/api/v1/orgs/${orgBId}/instances/${instBId}/transition`).send({
        toStageId: wfBDoneStageId,
      }),
      orgAAgent.get(`/api/v1/orgs/${orgBId}/instances/${instBId}/comments`),
      orgAAgent.post(`/api/v1/orgs/${orgBId}/instances/${instBId}/comments`).send({
        body: "Injected",
      }),
      orgAAgent.get(`/api/v1/orgs/${orgBId}/activity`),
      orgAAgent.get(`/api/v1/orgs/${orgBId}/notifications`),
      orgAAgent.get(`/api/v1/orgs/${orgBId}/dashboard`),
    ]);

    for (const res of directChecks) {
      expect(res.status).toBe(403);
    }

    // 2. Mixed-ID IDOR attack: Org A URL + Org B resource ID must return 404 and leak nothing
    const mixedChecks = await Promise.all([
      orgAAgent.get(`/api/v1/orgs/${orgAId}/workflows/${wfBId}`),
      orgAAgent.patch(`/api/v1/orgs/${orgAId}/workflows/${wfBId}`).send({ name: "Hijacked" }),
      orgAAgent.post(`/api/v1/orgs/${orgAId}/instances`).send({
        templateId: wfBId,
        title: "Cross-tenant spawn",
      }),
      orgAAgent.get(`/api/v1/orgs/${orgAId}/instances/${instBId}`),
      orgAAgent.patch(`/api/v1/orgs/${orgAId}/instances/${instBId}`).send({ title: "Hijacked" }),
      orgAAgent.post(`/api/v1/orgs/${orgAId}/instances/${instBId}/transition`).send({
        toStageId: wfBDoneStageId,
      }),
      orgAAgent.get(`/api/v1/orgs/${orgAId}/instances/${instBId}/comments`),
      orgAAgent.post(`/api/v1/orgs/${orgAId}/instances/${instBId}/comments`).send({
        body: "Cross-tenant comment",
      }),
    ]);

    for (const res of mixedChecks) {
      expect(res.status).toBe(404);
      expect(JSON.stringify(res.body)).not.toContain("Beta Secret Workflow");
      expect(JSON.stringify(res.body)).not.toContain("Confidential Beta Incident");
      expect(JSON.stringify(res.body)).not.toContain("Private Beta Note");
    }
  });
});
