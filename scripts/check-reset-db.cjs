require("dotenv").config();
const { PrismaClient } = require("@prisma/client");

const db = new PrismaClient();

async function main() {
  try {
    const u = await db.user.findUnique({
      where: { email: "sunnywazir61@gmail.com" },
      select: { id: true, isActive: true, email: true },
    });
    console.log("user:", u);
    const c = await db.passwordResetToken.count();
    console.log("token count:", c);
  } catch (e) {
    console.error("ERR:", e.message);
    console.error(e);
  } finally {
    await db.$disconnect();
  }
}

main();
