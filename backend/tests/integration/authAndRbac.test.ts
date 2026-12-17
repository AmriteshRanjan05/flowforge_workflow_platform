import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../src/config/prisma.js";
import { app, registerUserAgent, resetDatabase } from "../helpers/testDb.js";

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Authentication, Organizations, Invitations, and RBAC", () => {
  it("registers, prevents duplicate email, logs out, and logs back in via HttpOnly session", async () => {
    const { agent, res } = await registerUserAgent({
      email: "owner@example.com",
      name: "Owner User",
    });

    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe("owner@example.com");
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.headers["set-cookie"]?.[0]).toContain("HttpOnly");

    const dup = await request(app).post("/api/v1/auth/register").send({
      email: "OWNER@example.com",
      name: "Dup",
      password: "StrongPass123!",
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe("EMAIL_IN_USE");

    const meRes = await agent.get("/api/v1/auth/me");
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe("owner@example.com");

    const logoutRes = await agent.post("/api/v1/auth/logout");
    expect(logoutRes.status).toBe(200);

    const afterLogout = await agent.get("/api/v1/auth/me");
    expect(afterLogout.status).toBe(401);

    const badLogin = await agent.post("/api/v1/auth/login").send({
      email: "owner@example.com",
      password: "WrongPassword!",
    });
    expect(badLogin.status).toBe(401);

    const goodLogin = await agent.post("/api/v1/auth/login").send({
      email: "owner@example.com",
      password: "StrongPass123!",
    });
    expect(goodLogin.status).toBe(200);
  });

  it("enforces organization creation, invitations, role updates, and RBAC boundaries", async () => {
    const { agent: ownerAgent } = await registerUserAgent({
      email: "owner@acme.dev",
      name: "Alice Owner",
    });
    const { agent: memberAgent } = await registerUserAgent({
      email: "member@acme.dev",
      name: "Bob Member",
    });
    const { agent: outsiderAgent } = await registerUserAgent({
      email: "other@acme.dev",
      name: "Eve Other",
    });

    const orgRes = await ownerAgent
      .post("/api/v1/orgs")
      .send({ name: "Acme Operations", slug: "acme-ops" });
    expect(orgRes.status).toBe(201);
    const orgId = orgRes.body.data.id as string;
    expect(orgRes.body.data.role).toBe("OWNER");

    const dupSlug = await ownerAgent
      .post("/api/v1/orgs")
      .send({ name: "Duplicate", slug: "acme-ops" });
    expect(dupSlug.status).toBe(409);

    const inviteRes = await ownerAgent
      .post(`/api/v1/orgs/${orgId}/invitations`)
      .send({ email: "member@acme.dev", role: "MEMBER" });
    expect(inviteRes.status).toBe(201);
    const inviteToken = inviteRes.body.data.inviteToken as string;

    const wrongAccept = await outsiderAgent.post(`/api/v1/invitations/${inviteToken}/accept`);
    expect(wrongAccept.status).toBe(403);
    expect(wrongAccept.body.error.code).toBe("EMAIL_MISMATCH");

    const acceptRes = await memberAgent.post(`/api/v1/invitations/${inviteToken}/accept`);
    expect(acceptRes.status).toBe(200);
    const memberMembershipId = acceptRes.body.data.membership.id as string;

    // Member cannot update org settings, invite others, or change roles
    const memberPatchOrg = await memberAgent
      .patch(`/api/v1/orgs/${orgId}`)
      .send({ name: "Hacked Name" });
    expect(memberPatchOrg.status).toBe(403);

    const memberInvite = await memberAgent
      .post(`/api/v1/orgs/${orgId}/invitations`)
      .send({ email: "someone@acme.dev", role: "MEMBER" });
    expect(memberInvite.status).toBe(403);

    // Owner cannot demote self when they are the only Owner
    const membersList = await ownerAgent.get(`/api/v1/orgs/${orgId}/members`);
    expect(membersList.status).toBe(200);
    const ownerMembership = membersList.body.data.find((m: { role: string }) => m.role === "OWNER");
    const demoteLastOwner = await ownerAgent
      .patch(`/api/v1/orgs/${orgId}/members/${ownerMembership.id}`)
      .send({ role: "ADMIN" });
    expect(demoteLastOwner.status).toBe(409);
    expect(demoteLastOwner.body.error.code).toBe("LAST_OWNER");

    // Promote Member to Admin, then verify Admin still cannot change member roles (Owner only)
    const promoteRes = await ownerAgent
      .patch(`/api/v1/orgs/${orgId}/members/${memberMembershipId}`)
      .send({ role: "ADMIN" });
    expect(promoteRes.status).toBe(200);
    expect(promoteRes.body.data.role).toBe("ADMIN");

    const adminUpdateRole = await memberAgent
      .patch(`/api/v1/orgs/${orgId}/members/${ownerMembership.id}`)
      .send({ role: "MEMBER" });
    expect(adminUpdateRole.status).toBe(403);
  });
});
