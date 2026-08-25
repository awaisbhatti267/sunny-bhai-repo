const { PrismaClient } = require("@prisma/client");
const db = new PrismaClient();

async function main() {
  const emails = [
    "sunnywazir61@gmail.com",
    "admin@hcm.com",
    "ahmed@hcm.com",
    "asad@hcm.com",
  ];
  for (const email of emails) {
    const u = await db.user.findUnique({
      where: { email },
      select: { email: true, isActive: true },
    });
    console.log(email, u ? "FOUND active=" + u.isActive : "NOT FOUND");
  }
  try {
    const t = await db.$queryRaw`SELECT COUNT(*)::int AS c FROM "PasswordResetToken"`;
    console.log("tokens:", t);
  } catch (e) {
    console.log("token table err:", e.message);
  }
  await db.$disconnect();
}

main();
