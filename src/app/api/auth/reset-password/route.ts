import { resetPasswordWithToken } from "@/lib/password-reset";
import { apiError } from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";
import { resetPasswordSchema } from "@/lib/validators";

export async function POST(req: Request) {
  try {
    const parsed = await parseBody(req, resetPasswordSchema);
    if (!parsed.ok) return parsed.error;

    const result = await resetPasswordWithToken(
      parsed.data.token,
      parsed.data.newPassword
    );

    if (!result.ok) {
      return apiError(result.error, 400, "VALIDATION");
    }

    return Response.json({
      success: true,
      message: "Password updated. You can sign in with your new password.",
    });
  } catch (err) {
    return serverError("auth/reset-password", err, "Failed to reset password");
  }
}
