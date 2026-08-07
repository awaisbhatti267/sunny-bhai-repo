import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Lightweight health check for Vercel / uptime monitors.
 * Public — no auth. Does not leak secrets or row data.
 */
export async function GET() {
  const started = Date.now();
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({
      ok: true,
      service: "worknest-hcm",
      db: "up",
      email: "mocked",
      latencyMs: Date.now() - started,
      ts: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[health]", err);
    return NextResponse.json(
      {
        ok: false,
        service: "worknest-hcm",
        db: "down",
        email: "mocked",
        latencyMs: Date.now() - started,
        ts: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
