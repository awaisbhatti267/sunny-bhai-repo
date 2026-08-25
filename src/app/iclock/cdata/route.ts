import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ingestBiometricPunch, parseAttLogBody } from "@/lib/physical-attendance";

export const dynamic = "force-dynamic";

/**
 * ZKTeco ADMS-compatible endpoint.
 * Device config: Cloud Server → your-host /iclock  (path /iclock/cdata)
 */
export async function GET(req: NextRequest) {
  const sn = req.nextUrl.searchParams.get("SN")?.trim();
  if (!sn) return new Response("OK", { status: 200 });

  const device = await db.biometricDevice.findFirst({
    where: { serialNumber: sn, isActive: true },
  });
  if (device) {
    await db.biometricDevice.update({
      where: { id: device.id },
      data: { lastSeenAt: new Date() },
    });
  }

  // Minimal options handshake
  const options = [
    "GET OPTION FROM: " + (sn || "UNKNOWN"),
    "Stamp=9999",
    "OpStamp=9999",
    "ErrorDelay=60",
    "Delay=30",
    "TransTimes=00:00;14:00",
    "TransInterval=1",
    "TransFlag=1111000000",
    "TimeZone=5",
    "Realtime=1",
    "Encrypt=0",
  ].join("\n");

  return new Response(options, {
    status: 200,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

export async function POST(req: NextRequest) {
  const sn = req.nextUrl.searchParams.get("SN")?.trim();
  const table = (req.nextUrl.searchParams.get("table") ?? "").toUpperCase();
  const body = await req.text();

  if (!sn) {
    return new Response("OK", { status: 200 });
  }

  const device = await db.biometricDevice.findFirst({
    where: { serialNumber: sn, isActive: true },
  });

  if (!device) {
    // Still ACK so device does not flood; HR must register SN first
    console.warn("[adms] unknown device SN=", sn);
    return new Response("OK", { status: 200 });
  }

  await db.biometricDevice.update({
    where: { id: device.id },
    data: { lastSeenAt: new Date() },
  });

  if (table === "ATTLOG" || body.includes("\t")) {
    const rows = parseAttLogBody(body);
    for (const row of rows) {
      try {
        await ingestBiometricPunch({
          companyId: device.companyId,
          deviceId: device.id,
          biometricPin: row.pin,
          punchedAt: row.punchedAt,
          punchType: row.punchType,
          verifyMode: row.verifyMode,
          rawLine: row.rawLine,
          source: "BIOMETRIC",
        });
      } catch (err) {
        console.error("[adms] punch ingest failed", err);
      }
    }
  }

  return new Response("OK", {
    status: 200,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
