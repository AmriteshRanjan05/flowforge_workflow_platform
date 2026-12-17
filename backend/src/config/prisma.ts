import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client.js";
import { env, validatePemCaFile, type DbSslMode } from "./env.js";

export type MariaDbAdapterPoolConfig = Exclude<
  ConstructorParameters<typeof PrismaMariaDb>[0],
  string | { getConnection: unknown }
>;

export interface MariaDbTlsOptions {
  sslMode: DbSslMode;
  sslCaPath?: string;
}

export function buildMariaDbPoolConfig(
  databaseUrl: string,
  tlsOpts: MariaDbTlsOptions = { sslMode: "disabled" },
): MariaDbAdapterPoolConfig {
  const parsed = new URL(databaseUrl);
  const allowPublicKeyRetrieval = parsed.searchParams.get("allowPublicKeyRetrieval") !== "false";

  const config: MariaDbAdapterPoolConfig = {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 3306,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: parsed.pathname.replace(/^\//, ""),
    allowPublicKeyRetrieval,
    connectionLimit: 10,
  };

  if (tlsOpts.sslMode === "verify_full") {
    if (!tlsOpts.sslCaPath) {
      throw new Error("DB_SSL_CA_PATH is required when DB_SSL_MODE=verify_full");
    }
    const caPem = validatePemCaFile(tlsOpts.sslCaPath);
    config.ssl = {
      ca: caPem,
      rejectUnauthorized: true,
    };
  }

  return config;
}

export const prisma = new PrismaClient({
  adapter: new PrismaMariaDb(
    buildMariaDbPoolConfig(env.DATABASE_URL, {
      sslMode: env.DB_SSL_MODE,
      ...(env.DB_SSL_CA_PATH ? { sslCaPath: env.DB_SSL_CA_PATH } : {}),
    }),
  ),
});

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
