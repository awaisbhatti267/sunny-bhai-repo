const crypto = require("crypto");
const { PrismaClient, Prisma } = require("@prisma/client");

const db = new PrismaClient();

function hashResetToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

async function main() {
  const tokens = await db.$queryRaw`
    SELECT id, "tokenHash", "expiresAt", "usedAt", "createdAt", "userId"
    FROM "PasswordResetToken"
    ORDER BY "createdAt" DESC
    LIMIT 5
  `;
  console.log("Recent tokens:", JSON.stringify(tokens, null, 2));

  const email = "sunnywazir61@gmail.com";
  const plain = crypto.randomBytes(32).toString("hex");
  const hash = hashResetToken(plain);
  const expiresAt = new Date(Date.now() + 3600000);
  const user = await db.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (!user) {
    console.log("user not found");
    return;
  }

  await db.$executeRaw(
    Prisma.sql`
      INSERT INTO "PasswordResetToken" (id, "userId", "tokenHash", "expiresAt", "createdAt")
      VALUES (${crypto.randomBytes(12).toString("hex")}, ${user.id}, ${hash}, ${expiresAt}, ${new Date()})
    `
  );

  const rows = await db.$queryRaw(
    Prisma.sql`
      SELECT t.id, t."usedAt", t."expiresAt", u."isActive" AS "isActive"
      FROM "PasswordResetToken" t
      INNER JOIN "User" u ON u.id = t."userId"
      WHERE t."tokenHash" = ${hash}
      LIMIT 1
    `
  );
  console.log("lookup row:", rows[0]);
  console.log("plain token for test:", plain);
  console.log(
    "checks:",
    !rows[0],
    rows[0]?.usedAt,
    rows[0]?.expiresAt,
    rows[0]?.expiresAt?.getTime?.(),
    rows[0]?.expiresAt instanceof Date
  );

  await db.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
