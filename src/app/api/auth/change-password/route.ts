import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { apiError } from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";
import { changePasswordSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return apiError("Unauthorized", 401, "UNAUTHORIZED");
  }

  try {
    const parsed = await parseBody(req, changePasswordSchema);
    if (!parsed.ok) return parsed.error;

    const { currentPassword, newPassword } = parsed.data;

    const user = await db.user.findUnique({ where: { id: session.user.id } });
    if (!user) return apiError("User not found", 404, "NOT_FOUND");

    const valid = await bcrypt.compare(currentPassword, user.password);
    if (!valid) {
      return apiError("Current password is incorrect", 400, "VALIDATION");
    }

    const hashed = await bcrypt.hash(newPassword, 12);
    const updated = await db.user.update({
      where: { id: user.id },
      data: { password: hashed, mustChangePassword: false },
      select: { mustChangePassword: true },
    });

    return NextResponse.json({
      success: true,
      mustChangePassword: updated.mustChangePassword,
      /** Client should re-login so JWT drops the force-password flag */
      reloginRequired: true,
    });
  } catch (err) {
    return serverError("auth/change-password", err, "Failed to change password");
  }
}
