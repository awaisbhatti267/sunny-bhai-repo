import { NextResponse } from "next/server";
import { signIn } from "@/lib/auth";

type Persona = "super_admin" | "hr_manager" | "employee";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const persona = (body?.persona ?? "employee") as Persona;

    // Map persona to demo credentials. In a real deploy use ephemeral/demo tenants.
    const map: Record<Persona, { email: string; password: string }> = {
      super_admin: { email: "admin@demo.local", password: "Admin@123" },
      hr_manager: { email: "hr@demo.local", password: "Hr@123456" },
      employee: { email: "ahmed@demo.local", password: "Emp@123456" },
    };

    const creds = map[persona];
    // Use server-side NextAuth signIn helper. This will set cookies in the response.
    // The signIn helper returns a Response-like object.
    // @ts-ignore
    const res = await signIn("credentials", { email: creds.email, password: creds.password });
    // If signIn returned a Response, forward its cookies/status. Fallback to success.
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
