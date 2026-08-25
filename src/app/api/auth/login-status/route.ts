import { NextResponse } from "next/server";
import { getLoginLockStatus } from "@/lib/login-rate-limit";

/** Public: check if an email is temporarily locked out (no user enumeration of existence). */
export async function GET(req: Request) {
  const email = new URL(req.url).searchParams.get("email") || "";
  if (!email.trim()) {
    return NextResponse.json({ locked: false, retryAfterSec: 0 });
  }
  const status = await getLoginLockStatus(email);
  return NextResponse.json({
    locked: status.locked,
    retryAfterSec: status.retryAfterSec,
  });
}
