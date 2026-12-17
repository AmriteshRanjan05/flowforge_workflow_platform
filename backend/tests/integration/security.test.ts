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
});
