import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../../src/config/prisma.js";
import { app } from "../helpers/testDb.js";

afterAll(async () => {
  await prisma.$disconnect();
});

describe("FlowForge API baseline & OpenAPI", () => {
  it("GET /api/v1/health returns 200 and reports MySQL up", async () => {
    const response = await request(app).get("/api/v1/health");

    expect(response.status).toBe(200);
    expect(response.headers["x-request-id"]).toBeTruthy();
    expect(response.body.data).toMatchObject({
      status: "ok",
      service: "flowforge-api",
      database: "up",
    });
  });

  it("GET /api/docs.json returns OpenAPI 3.1 specification and /api/docs serves Swagger UI", async () => {
    const response = await request(app).get("/api/docs.json");
    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe("3.1.0");
    expect(response.body.paths["/orgs/{orgId}/instances/{instanceId}/transition"]).toBeDefined();

    const docsHtml = await request(app).get("/api/docs/");
    expect(docsHtml.status).toBe(200);
    expect(docsHtml.text).toContain("Swagger UI");
  });

  it("returns structured 404 JSON for unknown routes", async () => {
    const response = await request(app).get("/api/v1/unknown-route");

    expect(response.status).toBe(404);
    expect(response.body.error).toMatchObject({
      code: "NOT_FOUND",
      message: "Route GET /api/v1/unknown-route not found",
    });
  });
});
