import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseEnv } from "../../src/config/env.js";
import { buildMariaDbPoolConfig } from "../../src/config/prisma.js";

const RDS_CA_PATH = path.resolve(process.cwd(), "certs/rds-global-bundle.pem");

describe("Production environment & RDS TLS configuration", () => {
  it("accepts local development configuration with DB_SSL_MODE=disabled", () => {
    const res = parseEnv({
      NODE_ENV: "development",
      PORT: "4000",
      CORS_ORIGIN: "http://localhost:5173",
      DATABASE_URL: "mysql://flowforge:flowforge_dev_password@localhost:3306/flowforge",
      DB_SSL_MODE: "disabled",
      SESSION_SECRET: "local-only-random-secret-key-at-least-32-chars",
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.DB_SSL_MODE).toBe("disabled");
    }
  });

  it("accepts valid production configuration with Amazon RDS CA verification enabled", () => {
    const res = parseEnv({
      NODE_ENV: "production",
      PORT: "4000",
      CORS_ORIGIN: "https://app.flowforge.example.com",
      DATABASE_URL:
        "mysql://flowforge:strong-db-pass@flowforge-rds.cluster.us-east-1.rds.amazonaws.com:3306/flowforge",
      DB_SSL_MODE: "verify_full",
      DB_SSL_CA_PATH: RDS_CA_PATH,
      SESSION_SECRET: "9a7b5c3d1e2f4a6b8c0d9e8f7a6b5c4d3e2f1a0b",
      TRUST_PROXY: "2",
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.DB_SSL_MODE).toBe("verify_full");
      expect(res.data.TRUST_PROXY).toBe(2);
    }
  });

  it("rejects insecure production configurations cleanly", () => {
    const missingTls = parseEnv({
      NODE_ENV: "production",
      CORS_ORIGIN: "http://app.example.com",
      DATABASE_URL: "mysql://u:p@rds.example.com:3306/flowforge",
      DB_SSL_MODE: "disabled",
      SESSION_SECRET: "replace-with-at-least-32-character-random-secret",
    });

    expect(missingTls.ok).toBe(false);
    if (!missingTls.ok) {
      expect(missingTls.errors.DB_SSL_MODE).toBeDefined();
      expect(missingTls.errors.CORS_ORIGIN).toBeDefined();
      expect(missingTls.errors.SESSION_SECRET).toBeDefined();
    }
  });

  it("rejects missing or invalid PEM CA certificate paths", () => {
    const tmpInvalidPem = path.join(os.tmpdir(), `invalid-ca-${Date.now()}.pem`);
    fs.writeFileSync(tmpInvalidPem, "not a certificate", "utf8");

    try {
      const missingFile = parseEnv({
        NODE_ENV: "production",
        CORS_ORIGIN: "https://app.example.com",
        DATABASE_URL: "mysql://u:p@rds.example.com:3306/flowforge",
        DB_SSL_MODE: "verify_full",
        DB_SSL_CA_PATH: "/nonexistent/rds-ca.pem",
        SESSION_SECRET: "9a7b5c3d1e2f4a6b8c0d9e8f7a6b5c4d3e2f1a0b",
      });
      expect(missingFile.ok).toBe(false);
      if (!missingFile.ok) {
        expect(missingFile.errors.DB_SSL_CA_PATH?.[0]).toContain("does not exist");
      }

      expect(() =>
        buildMariaDbPoolConfig("mysql://u:p@rds.example.com:3306/flowforge", {
          sslMode: "verify_full",
          sslCaPath: tmpInvalidPem,
        }),
      ).toThrow(/valid PEM certificate/);
    } finally {
      fs.unlinkSync(tmpInvalidPem);
    }
  });

  it("builds MariaDB adapter pool config with rejectUnauthorized=true and Amazon RDS CA", () => {
    const tlsConfig = buildMariaDbPoolConfig(
      "mysql://flowforge:pass@flowforge.rds.amazonaws.com:3306/flowforge?allowPublicKeyRetrieval=false",
      {
        sslMode: "verify_full",
        sslCaPath: RDS_CA_PATH,
      },
    );

    expect(tlsConfig.allowPublicKeyRetrieval).toBe(false);
    expect(tlsConfig.ssl).toBeDefined();
    const sslObj = tlsConfig.ssl as {
      ca?: string;
      rejectUnauthorized?: boolean;
    };
    expect(sslObj.rejectUnauthorized).toBe(true);
    expect(sslObj.ca).toContain("-----BEGIN CERTIFICATE-----");

    const urlInferred = parseEnv({
      NODE_ENV: "production",
      CORS_ORIGIN: "https://app.flowforge.example.com,https://admin.flowforge.example.com",
      DATABASE_URL: "mysql://u:p@flowforge.rds.amazonaws.com:3306/flowforge?sslmode=verify_full",
      DB_SSL_CA_PATH: RDS_CA_PATH,
      SESSION_SECRET: "9a7b5c3d1e2f4a6b8c0d9e8f7a6b5c4d3e2f1a0b",
    });
    expect(urlInferred.ok).toBe(true);

    const wildcardOrigin = parseEnv({
      NODE_ENV: "production",
      CORS_ORIGIN: "*",
      DATABASE_URL: "mysql://u:p@flowforge.rds.amazonaws.com:3306/flowforge?sslmode=verify_full",
      DB_SSL_CA_PATH: RDS_CA_PATH,
      SESSION_SECRET: "9a7b5c3d1e2f4a6b8c0d9e8f7a6b5c4d3e2f1a0b",
    });
    expect(wildcardOrigin.ok).toBe(false);

    const localConfig = buildMariaDbPoolConfig("mysql://flowforge:pass@127.0.0.1:3306/flowforge", {
      sslMode: "disabled",
    });
    expect(localConfig.ssl).toBeUndefined();
    expect(localConfig.allowPublicKeyRetrieval).toBe(true);
  });
});
