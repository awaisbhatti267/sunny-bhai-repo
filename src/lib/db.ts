import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Prefer a modest pool in local/dev so jwt refresh + RSC queries don't
 * exhaust Supabase pooler (default Prisma limit is often too high for free tiers).
 * Override with DATABASE_URL `connection_limit=` if needed.
 */
export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
