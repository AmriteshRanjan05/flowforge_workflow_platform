import { createServer } from "node:http";
import request from "supertest";
import { describe, expect, it } from "vitest";
import type { Request } from "express";
import { createApp } from "../../src/app.js";
import { configureHttpServerTimeouts, HTTP_SERVER_TIMEOUTS_MS } from "../../src/server.js";
import { resolveClientIp } from "../../src/utils/clientIp.js";

function mockRequest(headers: Record<string, string>, remoteAddress = "10.20.1.5"): Request {
  const lowered: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    lowered[k.toLowerCase()] = v;
  }
  return {
    socket: { remoteAddress },
    get(name: string) {
      return lowered[name.toLowerCase()];
    },
  } as unknown as Request;
}

describe("Client IP resolution (X-Forwarded-For & RFC 7239 Forwarded) and HTTP security controls", () => {
  it("ignores X-Forwarded-For and Forwarded when trustProxy is 0", () => {
    const req = mockRequest(
      {
        "x-forwarded-for": "198.51.100.20",
        forwarded: "for=198.51.100.21;proto=https",
      },
      "203.0.113.9",
    );
    expect(resolveClientIp(req, { trustProxy: 0 })).toBe("203.0.113.9");
  });

  it("extracts client IP from RFC 7239 Forwarded right-to-left when X-Forwarded-For is omitted", () => {
    const req = mockRequest(
      {
        forwarded: 'for="198.51.100.44:54321";proto=https, for=203.0.113.8;host=example.vercel.app',
      },
      "::ffff:10.20.1.12",
    );
    expect(
      resolveClientIp(req, {
        trustProxy: 2,
        trustedProxyCidrs: ["10.20.0.0/16"],
      }),
    ).toBe("198.51.100.44");
  });

  it("parses quoted IPv6 Forwarded entries and stops before spoofed or obfuscated left entries", () => {
    const req = mockRequest(
      {
        forwarded: 'for=1.2.3.4, for=_hidden, for="[2001:db8::9]:8443", for=203.0.113.8',
      },
      "10.20.2.15",
    );
    expect(
      resolveClientIp(req, {
        trustProxy: 2,
        trustedProxyCidrs: ["10.20.0.0/16"],
      }),
    ).toBe("2001:db8::9");
  });

  it("ignores Forwarded headers when remoteAddress is outside trustedProxyCidrs", () => {
    const req = mockRequest(
      {
        forwarded: "for=198.51.100.77, for=203.0.113.8",
      },
      "192.0.2.55",
    );
    expect(
      resolveClientIp(req, {
        trustProxy: 2,
        trustedProxyCidrs: ["10.20.0.0/16"],
      }),
    ).toBe("192.0.2.55");
  });

  it("applies bounded request, header, and keep-alive timeouts on HTTP server", () => {
    const server = configureHttpServerTimeouts(createServer());
    expect(server.requestTimeout).toBe(HTTP_SERVER_TIMEOUTS_MS.requestTimeout);
    expect(server.headersTimeout).toBe(HTTP_SERVER_TIMEOUTS_MS.headersTimeout);
    expect(server.keepAliveTimeout).toBe(HTTP_SERVER_TIMEOUTS_MS.keepAliveTimeout);
    expect(server.requestTimeout).toBeLessThan(120_000);
    server.close();
  });

  it("disables Swagger UI CSP bypass and preserves CSP header when enableApiDocs=false", async () => {
    const prodApp = createApp({ enableApiDocs: false });
    const docsRes = await request(prodApp).get("/api/docs/");
    expect(docsRes.status).toBe(404);
    expect(docsRes.headers["content-security-policy"]).toBeTruthy();

    const specRes = await request(prodApp).get("/api/docs.json");
    expect(specRes.status).toBe(200);
    expect(specRes.headers["content-security-policy"]).toContain("default-src 'self'");
  });
});
