/**
 * Enable PostgreSQL trigram indexes for ILIKE / contains search on large employee tables.
 * Run once against Supabase: `npx ts-node --project tsconfig.seed.json scripts/enable-search-indexes.ts`
 *
 * Safe to re-run (IF NOT EXISTS).
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  console.log("Enabling pg_trgm + GIN indexes for employee / user search…");

  await db.$executeRawUnsafe(`CREATE EXTENSION IF NOT EXISTS pg_trgm;`);

  await db.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "Employee_firstName_trgm_idx"
    ON "Employee" USING gin ("firstName" gin_trgm_ops);
  `);
  await db.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "Employee_lastName_trgm_idx"
    ON "Employee" USING gin ("lastName" gin_trgm_ops);
  `);
  await db.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "Employee_email_trgm_idx"
    ON "Employee" USING gin ("email" gin_trgm_ops);
  `);
  await db.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "Employee_empCode_trgm_idx"
    ON "Employee" USING gin ("empCode" gin_trgm_ops);
  `);
  await db.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "User_name_trgm_idx"
    ON "User" USING gin ("name" gin_trgm_ops);
  `);

  console.log("Done. Contains/ILIKE search can use GIN trigram indexes.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
