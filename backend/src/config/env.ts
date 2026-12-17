import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { compileTrustedProxyCidrs } from "../utils/clientIp.js";

export type DbSslMode = "disabled" | "verify_full";

const PLACEHOLDER_SECRET_FRAGMENTS = [
  "replace-with-",
  "ci-only-placeholder",
  "e2e-local-only",
  "changeme",
  "dev-secret",
  "placeholder",
];

function inferSslModeFromDatabaseUrl(rawUrl: string): DbSslMode | undefined {
  try {
    const parsed = new URL(rawUrl);
    const sslMode = parsed.searchParams.get("sslmode")?.trim().toLowerCase();
    if (sslMode === "verify_full" || sslMode === "verify-full" || sslMode === "required") {
      return "verify_full";
    }
    if (
      parsed.searchParams.get("ssl") === "true" ||
      parsed.searchParams.get("sslaccept") === "strict"
    ) {
      return "verify_full";
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function resolveDefaultCaPath(): string {
  const localCert = path.resolve(process.cwd(), "certs/rds-global-bundle.pem");
  if (fs.existsSync(localCert)) {
    return localCert;
  }
  return "/app/certs/rds-global-bundle.pem";
}

export function validatePemCaFile(caPath: string): string {
  if (!fs.existsSync(caPath)) {
    throw new Error(`DB_SSL_CA_PATH file does not exist: ${caPath}`);
  }
  const pem = fs.readFileSync(caPath, "utf8");
  if (!pem.includes("-----BEGIN CERTIFICATE-----")) {
    throw new Error(`DB_SSL_CA_PATH does not contain valid PEM certificate data: ${caPath}`);
  }
  return pem;
}

const rawEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().min(1).default("http://localhost:5173"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DB_SSL_MODE: z.enum(["disabled", "verify_full"]).optional(),
  DB_SSL_CA_PATH: z.string().optional(),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters long"),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(168),
  COOKIE_NAME: z.string().min(1).default("flowforge_session"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  TRUSTED_PROXY_CIDRS: z.string().optional(),
});

export interface AppEnv {
  NODE_ENV: "development" | "test" | "production";
  PORT: number;
  CORS_ORIGIN: string;
  DATABASE_URL: string;
  DB_SSL_MODE: DbSslMode;
  DB_SSL_CA_PATH?: string;
  SESSION_SECRET: string;
  SESSION_TTL_HOURS: number;
  COOKIE_NAME: string;
  LOG_LEVEL: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
  TRUST_PROXY: number;
  TRUSTED_PROXY_CIDRS: string[];
}

export function parseEnv(
  source: Record<string, string | undefined>,
): { ok: true; data: AppEnv } | { ok: false; errors: Record<string, string[]> } {
  const base = rawEnvSchema.safeParse(source);
  if (!base.success) {
    return { ok: false, errors: base.error.flatten().fieldErrors as Record<string, string[]> };
  }

  const data = base.data;
  const fieldErrors: Record<string, string[]> = {};

  try {
    const parsedDbUrl = new URL(data.DATABASE_URL);
    if (
      parsedDbUrl.protocol !== "mysql:" ||
      !parsedDbUrl.hostname ||
      !parsedDbUrl.pathname.replace(/^\//, "")
    ) {
      fieldErrors.DATABASE_URL = [
        "DATABASE_URL must be a valid mysql:// URL including host and database name",
      ];
    }
  } catch {
    fieldErrors.DATABASE_URL = ["DATABASE_URL must be a valid URL"];
  }

  const effectiveSslMode: DbSslMode =
    data.DB_SSL_MODE ?? inferSslModeFromDatabaseUrl(data.DATABASE_URL) ?? "disabled";
  const effectiveCaPath =
    data.DB_SSL_CA_PATH?.trim() ||
    (effectiveSslMode !== "disabled" ? resolveDefaultCaPath() : undefined);

  if (effectiveSslMode !== "disabled") {
    if (!effectiveCaPath) {
      fieldErrors.DB_SSL_CA_PATH = ["DB_SSL_CA_PATH is required when DB_SSL_MODE is enabled"];
    } else {
      try {
        validatePemCaFile(effectiveCaPath);
      } catch (err) {
        fieldErrors.DB_SSL_CA_PATH = [
          err instanceof Error ? err.message : "Invalid DB_SSL_CA_PATH",
        ];
      }
    }
  }

  if (data.NODE_ENV === "production") {
    const lowerSecret = data.SESSION_SECRET.toLowerCase();
    if (PLACEHOLDER_SECRET_FRAGMENTS.some((frag) => lowerSecret.includes(frag))) {
      fieldErrors.SESSION_SECRET = [
        "SESSION_SECRET must not use a development or placeholder value in production",
      ];
    }

    const origins = data.CORS_ORIGIN.split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (origins.length === 0) {
      fieldErrors.CORS_ORIGIN = [
        "CORS_ORIGIN must specify at least one explicit HTTPS origin in production",
      ];
    } else {
      for (const origin of origins) {
        if (origin === "*") {
          fieldErrors.CORS_ORIGIN = ["CORS_ORIGIN must not contain wildcard '*' in production"];
          break;
        }
        try {
          const parsedOrigin = new URL(origin);
          if (parsedOrigin.protocol !== "https:") {
            fieldErrors.CORS_ORIGIN = [
              `CORS_ORIGIN entries must use https:// in production (got ${origin})`,
            ];
            break;
          }
        } catch {
          fieldErrors.CORS_ORIGIN = [`CORS_ORIGIN contains invalid URL: ${origin}`];
          break;
        }
      }
    }

    if (effectiveSslMode === "disabled") {
      fieldErrors.DB_SSL_MODE = ["DB_SSL_MODE must be 'verify_full' when NODE_ENV=production"];
    }
  }

  const trustedProxyCidrs = (data.TRUSTED_PROXY_CIDRS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  try {
    compileTrustedProxyCidrs(trustedProxyCidrs);
  } catch (err) {
    fieldErrors.TRUSTED_PROXY_CIDRS = [
      err instanceof Error ? err.message : "Invalid TRUSTED_PROXY_CIDRS",
    ];
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, errors: fieldErrors };
  }

  return {
    ok: true,
    data: {
      ...data,
      TRUSTED_PROXY_CIDRS: trustedProxyCidrs,
      DB_SSL_MODE: effectiveSslMode,
      ...(effectiveCaPath ? { DB_SSL_CA_PATH: effectiveCaPath } : {}),
    },
  };
}

const parsed = parseEnv(process.env);

if (!parsed.ok) {
  console.error("Invalid environment configuration:", parsed.errors);
  process.exit(1);
}

export const env: AppEnv = parsed.data;
