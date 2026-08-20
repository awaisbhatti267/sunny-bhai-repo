import {
  PASSWORD_RESET_GENERIC_MSG,
  requestPasswordReset,
} from "@/lib/password-reset";
import { parseBody, serverError } from "@/lib/validate";
import { forgotPasswordSchema } from "@/lib/validators";

export async function POST(req: Request) {
  try {
    const parsed = await parseBody(req, forgotPasswordSchema);
    if (!parsed.ok) return parsed.error;

    const result = await requestPasswordReset(parsed.data.email);

    return Response.json({
      success: true,
      message: PASSWORD_RESET_GENERIC_MSG,
      ...(process.env.NODE_ENV !== "production" && result.devResetUrl
        ? {
            devResetUrl: result.devResetUrl,
            emailSent: result.emailSent ?? false,
            emailError: result.emailError ?? null,
          }
        : {}),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not process reset request";
    console.error("[api:auth/forgot-password]", message, err);
    return serverError(
      "auth/forgot-password",
      err,
      message.includes("PasswordResetToken")
        ? "Password reset is not ready yet — restart the dev server, then run: npx prisma generate"
        : "Could not process reset request"
    );
  }
}
