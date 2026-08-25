import { requestPasswordReset } from "../src/lib/password-reset";
import { db } from "../src/lib/db";
import { isMailConfigured } from "../src/lib/mail";

async function main() {
  const email = process.argv[2] || "sunnywazir61@gmail.com";
  console.log("mail configured:", isMailConfigured());
  const user = await db.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true, email: true, isActive: true },
  });
  console.log("user:", user);
  try {
    const result = await requestPasswordReset(email);
    console.log("result:", result);
  } catch (e) {
    console.error("ERROR:", e);
  } finally {
    await db.$disconnect();
  }
}

main();
