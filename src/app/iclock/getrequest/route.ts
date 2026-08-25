import { NextRequest } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** ZKTeco polls for pending commands — return OK (no remote cmds in v1). */
export async function GET(req: NextRequest) {
  const sn = req.nextUrl.searchParams.get("SN")?.trim();
  if (sn) {
    await db.biometricDevice.updateMany({
      where: { serialNumber: sn, isActive: true },
      data: { lastSeenAt: new Date() },
    });
  }
  return new Response("OK", {
    status: 200,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
