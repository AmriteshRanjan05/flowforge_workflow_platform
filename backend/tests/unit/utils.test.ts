import { describe, expect, it } from "vitest";
import { hashPassword, hashToken, verifyPassword } from "../../src/utils/crypto.js";
import { buildPaginationMeta } from "../../src/utils/pagination.js";
import { slugify } from "../../src/utils/validation.js";

describe("FlowForge utility unit tests", () => {
  it("builds accurate pagination metadata", () => {
    expect(buildPaginationMeta(1, 20, 0)).toEqual({
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 1,
    });
    expect(buildPaginationMeta(2, 10, 25)).toEqual({
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
    });
  });

  it("slugifies organization names cleanly", () => {
    expect(slugify("Acme Engineering & Ops!")).toBe("acme-engineering-ops");
    expect(slugify("  ---Hello World---  ")).toBe("hello-world");
  });

  it("hashes and verifies Argon2id passwords and SHA-256 tokens", async () => {
    const hash = await hashPassword("MySecretPass123!");
    expect(hash).not.toContain("MySecretPass123!");
    expect(await verifyPassword(hash, "MySecretPass123!")).toBe(true);
    expect(await verifyPassword(hash, "WrongPass")).toBe(false);

    const tokenHash = hashToken("sample-token");
    expect(tokenHash).toHaveLength(64);
    expect(tokenHash).toBe(hashToken("sample-token"));
  });
});
