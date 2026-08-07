import { PrismaClient } from "@prisma/client";
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
import { resolve } from "path";

function loadEnv() {
  const raw = readFileSync(resolve(process.cwd(), ".env"), "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

async function main() {
  loadEnv();

  const prisma = new PrismaClient();
  const userCount = await prisma.user.count();
  const company = await prisma.company.findFirst({
    where: { slug: "worknest-demo" },
  });
  const admin = await prisma.user.findUnique({
    where: { email: "admin@hcm.com" },
  });
  console.log(`USER_COUNT=${userCount}`);
  console.log(`COMPANY=${company?.name ?? "MISSING"}`);
  console.log(`ADMIN=${admin ? "OK" : "MISSING"}`);
  await prisma.$disconnect();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const sb = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64"
  );

  const { error } = await sb.storage
    .from("avatars")
    .upload("verify/test.png", png, { contentType: "image/png", upsert: true });

  if (error) {
    console.error("UPLOAD_ERR", error.message);
    process.exit(1);
  }

  const publicUrl = sb.storage.from("avatars").getPublicUrl("verify/test.png")
    .data.publicUrl;
  console.log(`UPLOAD_OK=${publicUrl}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
