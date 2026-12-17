import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client.js";
import { env } from "./env.js";

function createMariaDbAdapter(databaseUrl: string): PrismaMariaDb {
  const parsed = new URL(databaseUrl);
  const allowPublicKeyRetrieval = parsed.searchParams.get("allowPublicKeyRetrieval") !== "false";

  return new PrismaMariaDb({
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 3306,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: parsed.pathname.replace(/^\//, ""),
    allowPublicKeyRetrieval,
    connectionLimit: 10,
  });
}

export const prisma = new PrismaClient({
  adapter: createMariaDbAdapter(env.DATABASE_URL),
});

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
