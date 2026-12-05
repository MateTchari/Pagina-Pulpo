import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { databaseUrl } from "./database-url";
export function createDb() {
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString: process.env.DATABASE_URL
        ? databaseUrl(process.env.DATABASE_URL)
        : undefined,
      // Each Vercel instance owns a pool; keep it small and release idle clients.
      max: 2,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 20_000,
    }),
  });
}
const globalDb = globalThis as unknown as { prisma?: PrismaClient };
export const db = globalDb.prisma ?? createDb();
// Reuse the client across server module bundles in production as well as dev.
globalDb.prisma = db;
