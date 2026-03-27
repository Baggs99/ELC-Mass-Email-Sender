import { PrismaClient } from "@prisma/client";

// Provide a safe default so the app doesn't crash when DATABASE_URL isn't set
// (e.g. on Render before the env var is configured in the dashboard).
// /tmp is always writable on Render's free tier; for persistent data set
// DATABASE_URL explicitly in the Render environment variables dashboard.
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = "file:/tmp/dev.db";
}

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
