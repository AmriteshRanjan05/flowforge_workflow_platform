import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { resetDatabase } from "../helpers/testDb.js";

beforeEach(async () => {
  await resetDatabase();
});

describe("Security Hardening: Rate Limiting, Trusted Proxy, and CSRF Guards", () => {
  it("ignores X-Forwarded-For when trustProxy=0 and throttles login by IP and hashed account", async () => {
    const restrictedApp = createApp({
      trustProxy: 0,
      rateLimits: {
        windowMs: 60_000,
        authIpMax: 5,
        loginAccountMax: 2,
        inviteAcceptMax: 2,
      },
    });

    await request(restrictedApp).post("/api/v1/auth/register").send({
      email: "alice@example.com",
      name: "Alice Member",
      password: "StrongPassword123!",
    });

    // Rotating X-Forwarded-For headers must still trigger account-aware login limit (2 allowed, 3rd -> 429)
    for (const fakeIp of ["198.51.100.1", "198.51.100.2"]) {
      const res = await request(restrictedApp)
        .post("/api/v1/auth/login")
        .set("X-Forwarded-For", fakeIp)
        .send({ email: "alice@example.com", password: "WrongPassword!" });
      expect(res.status).toBe(401);
    }

    const accountBlocked = await request(restrictedApp)
      .post("/api/v1/auth/login")
      .set("X-Forwarded-For", "198.51.100.3")
      .send({ email: "ALICE@EXAMPLE.COM", password: "WrongPassword!" });
    expect(accountBlocked.status).toBe(429);
    expect(accountBlocked.body.error.code).toBe("RATE_LIMITED");
  });

  it("enforces trustProxy=1 for distinct client X-Forwarded-For IPs and throttles invitation acceptance", async () => {
    const albApp = createApp({
      trustProxy: 1,
      rateLimits: {
        windowMs: 60_000,
        authIpMax: 2,
        loginAccountMax: 5,
        inviteAcceptMax: 2,
      },
    });

    const userA = request.agent(albApp);
    const regA = await userA
      .post("/api/v1/auth/register")
      .set("X-Forwarded-For", "203.0.113.10")
      .send({
        email: "proxya@example.com",
        name: "Proxy A",
        password: "StrongPassword123!",
      });
    expect(regA.status).toBe(201);

    // Separate client IP gets its own bucket behind single trusted ALB hop
    const userB = request.agent(albApp);
    const regB = await userB
      .post("/api/v1/auth/register")
      .set("X-Forwarded-For", "203.0.113.11")
      .send({
        email: "proxyb@example.com",
        name: "Proxy B",
        password: "StrongPassword123!",
      });
    expect(regB.status).toBe(201);

    // Invitation acceptance limiter triggers after 2 requests from same IP
    for (let i = 0; i < 2; i++) {
      const r = await userA
        .post("/api/v1/invitations/nonexistent-token/accept")
        .set("X-Forwarded-For", "203.0.113.10");
      expect(r.status).toBe(404);
    }
    const throttledInvite = await userA
      .post("/api/v1/invitations/nonexistent-token/accept")
      .set("X-Forwarded-For", "203.0.113.10");
    expect(throttledInvite.status).toBe(429);
  });

  it("blocks mismatched Origin, cross-site Sec-Fetch-Site, and non-JSON content types while keeping logout/CLI working", async () => {
    const appInstance = createApp();
    const agent = request.agent(appInstance);

    const reg = await agent.post("/api/v1/auth/register").send({
      email: "csrf@example.com",
      name: "CSRF Tester",
      password: "StrongPassword123!",
    });
    expect(reg.status).toBe(201);

    // Mismatched Origin -> 403
    const badOrigin = await agent
      .post("/api/v1/orgs")
      .set("Origin", "https://evil.example")
      .send({ name: "Evil Org", slug: "evil-org" });
    expect(badOrigin.status).toBe(403);
    expect(badOrigin.body.error.code).toBe("CSRF_FORBIDDEN");

    // Sec-Fetch-Site: cross-site -> 403
    const crossSite = await agent.post("/api/v1/auth/logout").set("Sec-Fetch-Site", "cross-site");
    expect(crossSite.status).toBe(403);

    // Same-site cookie request without matching Origin -> 403
    const sameSiteNoOrigin = await agent
      .post("/api/v1/auth/logout")
      .set("Sec-Fetch-Site", "same-site");
    expect(sameSiteNoOrigin.status).toBe(403);

    // text/plain on JSON-body route -> 415
    const badMedia = await agent
      .post("/api/v1/orgs")
      .set("Content-Type", "text/plain")
      .send('{"name":"Bad Media","slug":"bad-media"}');
    expect(badMedia.status).toBe(415);
    expect(badMedia.body.error.code).toBe("UNSUPPORTED_MEDIA_TYPE");

    // Valid allowed Origin + bodyless logout succeeds
    const validLogout = await agent
      .post("/api/v1/auth/logout")
      .set("Origin", "http://localhost:5173")
      .set("Sec-Fetch-Site", "same-site");
    expect(validLogout.status).toBe(200);
    expect(validLogout.body.data.loggedOut).toBe(true);
  });

  it("extracts RFC 7239 Forwarded client IP behind AWS HTTP API without trusting spoofed left entries", async () => {
    const httpApiApp = createApp({
      trustProxy: 2,
      trustedProxyCidrs: ["127.0.0.1/32", "::1/128"],
      rateLimits: {
        windowMs: 60_000,
        authRegisterIpMax: 2,
        authLoginIpMax: 5,
        loginAccountMax: 10,
      },
    });

    // Two registrations from real client IP 198.51.100.40 via edge hop 203.0.113.8 succeed
    for (const [idx, spoofLeft] of ["1.1.1.1", "8.8.8.8"].entries()) {
      const res = await request(httpApiApp)
        .post("/api/v1/auth/register")
        .set(
          "Forwarded",
          `for=${spoofLeft}, for=_hidden, for="198.51.100.40:443";proto=https, for=203.0.113.8`,
        )
        .send({
          email: `fwd${idx}@example.com`,
          name: `Fwd User ${idx}`,
          password: "StrongPassword123!",
        });
      expect(res.status).toBe(201);
    }

    // 3rd attempt from same real client IP even with new spoofed left IP hits 429 RATE_LIMITED
    const blocked = await request(httpApiApp)
      .post("/api/v1/auth/register")
      .set("Forwarded", `for=9.9.9.9, for=_hidden, for=198.51.100.40, for=203.0.113.8`)
      .send({
        email: "fwd2@example.com",
        name: "Fwd Blocked",
        password: "StrongPassword123!",
      });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("RATE_LIMITED");

    // Different real client IP gets an independent bucket
    const distinctClient = await request(httpApiApp)
      .post("/api/v1/auth/register")
      .set("Forwarded", `for=198.51.100.41, for=203.0.113.8`)
      .send({
        email: "fwd-other@example.com",
        name: "Fwd Other",
        password: "StrongPassword123!",
      });
    expect(distinctClient.status).toBe(201);
  });

  it("enforces authenticated org/user rate limits, cross-tenant isolation, prod CSP, and 413 payload caps", async () => {
    const throttledApp = createApp({
      enableApiDocs: false,
      rateLimits: {
        apiWindowMs: 60_000,
        orgCreateMax: 2,
        orgWriteMax: 2,
        orgTenantWriteMax: 10,
        expensiveReadMax: 2,
      },
    });

    const ownerAgent = request.agent(throttledApp);
    await ownerAgent.post("/api/v1/auth/register").send({
      email: "owner-rl@example.com",
      name: "Owner RL",
      password: "StrongPassword123!",
    });

    const org1 = await ownerAgent.post("/api/v1/orgs").send({ name: "RL Org 1", slug: "rl-org-1" });
    expect(org1.status).toBe(201);
    const orgId = org1.body.data.id as string;

    const org2 = await ownerAgent.post("/api/v1/orgs").send({ name: "RL Org 2", slug: "rl-org-2" });
    expect(org2.status).toBe(201);

    // 3rd org creation by same user hits orgCreateMax=2
    const org3 = await ownerAgent.post("/api/v1/orgs").send({ name: "RL Org 3", slug: "rl-org-3" });
    expect(org3.status).toBe(429);
    expect(org3.body.error.code).toBe("RATE_LIMITED");

    // Cross-tenant user rejected with 403 FORBIDDEN even before reaching org handlers
    const outsiderAgent = request.agent(throttledApp);
    await outsiderAgent.post("/api/v1/auth/register").send({
      email: "outsider-rl@example.com",
      name: "Outsider RL",
      password: "StrongPassword123!",
    });
    const crossTenant = await outsiderAgent.get(`/api/v1/orgs/${orgId}/dashboard`);
    expect(crossTenant.status).toBe(403);

    // Authenticated expensive dashboard query limited after 2 hits per user/org
    expect((await ownerAgent.get(`/api/v1/orgs/${orgId}/dashboard`)).status).toBe(200);
    expect((await ownerAgent.get(`/api/v1/orgs/${orgId}/dashboard`)).status).toBe(200);
    const dashThrottled = await ownerAgent.get(`/api/v1/orgs/${orgId}/dashboard`);
    expect(dashThrottled.status).toBe(429);

    // Production Swagger UI is disabled and Content-Security-Policy remains intact
    const prodDocs = await request(throttledApp).get("/api/docs/");
    expect(prodDocs.status).toBe(404);
    expect(prodDocs.headers["content-security-policy"]).toBeTruthy();

    // Oversized JSON body > 1 MB returns 413 PAYLOAD_TOO_LARGE
    const hugePayload = JSON.stringify({ name: "x".repeat(1_200_000), slug: "huge-org" });
    const tooLarge = await ownerAgent
      .post("/api/v1/orgs")
      .set("Content-Type", "application/json")
      .send(hugePayload);
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.error.code).toBe("PAYLOAD_TOO_LARGE");
  });
});
