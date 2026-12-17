import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/config/prisma.js";

const app = createApp();

afterAll(async () => {
  await prisma.$disconnect();
});

describe("FlowForge API baseline", () => {
  it("GET /api/v1/health returns 200 and reports MySQL up", async () => {
    const response = await request(app).get("/api/v1/health");

    expect(response.status).toBe(200);
    expect(response.headers["x-request-id"]).toBeTruthy();
    expect(response.body.data).toMatchObject({
      status: "ok",
      service: "flowforge-api",
      database: "up",
    });
    expect(typeof response.body.data.timestamp).toBe("string");
  });

  it("returns structured 404 JSON for unknown routes", async () => {
    const response = await request(app).get("/api/v1/unknown-route");

    expect(response.status).toBe(404);
    expect(response.body.error).toMatchObject({
      code: "NOT_FOUND",
      message: "Route GET /api/v1/unknown-route not found",
    });
    expect(typeof response.body.error.requestId).toBe("string");
  });
});
