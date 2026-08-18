"use server";

import { signIn, signOut } from "@/lib/auth";
import { AuthError, CredentialsSignin } from "next-auth";
import { getLoginLockStatus } from "@/lib/login-rate-limit";
import { loginSchema, zodErrorMessage } from "@/lib/validators";

export async function loginAction(email: string, password: string) {
  const parsed = loginSchema.safeParse({ email, password });
  if (!parsed.success) {
    return { error: zodErrorMessage(parsed.error) };
  }

  const lock = await getLoginLockStatus(parsed.data.email);
  if (lock.locked) {
    return {
      error: `Too many failed attempts. Try again in ${lock.retryAfterSec}s.`,
    };
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof CredentialsSignin) {
      const code = (error as { code?: string }).code;
      if (code === "locked" || /too many failed/i.test(error.message || "")) {
        return {
          error:
            error.message ||
            "Too many failed attempts. Please try again later.",
        };
      }
    }
    if (error instanceof AuthError) {
      return { error: "Invalid email or password. Please try again." };
    }
    throw error;
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}
