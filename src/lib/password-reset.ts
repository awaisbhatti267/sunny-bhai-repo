import crypto from "crypto";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { sendEmail, isMailConfigured } from "@/lib/mail";
import { clearLoginFailures } from "@/lib/login-rate-limit";

const TOKEN_BYTES = 32;
const EXPIRE_MS = 60 * 60 * 1000;
const MAX_REQUESTS_PER_HOUR = 3;

type ResetTokenRow = {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  isActive: boolean;
};

export const PASSWORD_RESET_GENERIC_MSG =
  "If an account exists for that email, we sent password reset instructions.";

export function appBaseUrl(): string {
  const raw =
    process.env.AUTH_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000";
  return raw.replace(/\/$/, "");
}

export function hashResetToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateResetToken(): string {
  return crypto.randomBytes(TOKEN_BYTES).toString("hex");
}

function newTokenId(): string {
  return crypto.randomBytes(12).toString("hex");
}

/** Raw SQL — works even when Prisma client wasn't regenerated after schema change. */
async function countRecentResetTokens(userId: string, since: Date): Promise<number> {
  const rows = await db.$queryRaw<Array<{ count: bigint | number }>>(
    Prisma.sql`
      SELECT COUNT(*)::int AS count
      FROM "PasswordResetToken"
      WHERE "userId" = ${userId}
        AND "createdAt" >= ${since}
    `
  );
  return Number(rows[0]?.count ?? 0);
}

function coerceDate(value: unknown): Date | null {
  if (value == null) return null;
  if (value instanceof Date) return value;
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d;
}


async function createResetTokenRow(opts: {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
}): Promise<void> {
  const now = new Date();
  await db.$executeRaw(
    Prisma.sql`
      INSERT INTO "PasswordResetToken" (id, "userId", "tokenHash", "expiresAt", "createdAt")
      VALUES (${newTokenId()}, ${opts.userId}, ${opts.tokenHash}, ${opts.expiresAt}, ${now})
    `
  );
}

async function findResetTokenRow(tokenHash: string): Promise<ResetTokenRow | null> {
  const rows = await db.$queryRaw<ResetTokenRow[]>(
    Prisma.sql`
      SELECT
        t.id,
        t."userId",
        t."tokenHash",
        t."expiresAt",
        t."usedAt",
        u."isActive" AS "isActive"
      FROM "PasswordResetToken" t
      INNER JOIN "User" u ON u.id = t."userId"
      WHERE t."tokenHash" = ${tokenHash}
      LIMIT 1
    `
  );
  return rows[0] ?? null;
}

async function markResetTokenUsed(id: string, userId: string, now: Date): Promise<void> {
  await db.$transaction([
    db.$executeRaw(
      Prisma.sql`
        UPDATE "PasswordResetToken"
        SET "usedAt" = ${now}
        WHERE id = ${id}
      `
    ),
    db.$executeRaw(
      Prisma.sql`
        UPDATE "PasswordResetToken"
        SET "usedAt" = ${now}
        WHERE "userId" = ${userId}
          AND "usedAt" IS NULL
      `
    ),
  ]);
}

function resetEmailHtml(opts: { name: string; resetUrl: string }) {
  return `
    <div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:24px">
      <h2 style="color:#0b3d91;margin:0 0 12px">Reset your EmpHCM password</h2>
      <p style="color:#334155;line-height:1.5">Hi ${opts.name},</p>
      <p style="color:#334155;line-height:1.5">
        We received a request to reset your password. Click the button below — this link expires in 1 hour.
      </p>
      <p style="margin:28px 0">
        <a href="${opts.resetUrl}"
           style="display:inline-block;background:#0b57d0;color:#fff;text-decoration:none;padding:12px 24px;border-radius:10px;font-weight:600">
          Reset password
        </a>
      </p>
      <p style="color:#64748b;font-size:13px;line-height:1.5">
        If you did not request this, you can ignore this email. Your password will not change.
      </p>
      <p style="color:#94a3b8;font-size:12px;word-break:break-all">${opts.resetUrl}</p>
    </div>
  `;
}

export async function requestPasswordReset(email: string): Promise<{
  ok: true;
  devResetUrl?: string;
  emailSent?: boolean;
  emailError?: string;
}> {
  const normalized = email.trim().toLowerCase();
  const user = await db.user.findUnique({
    where: { email: normalized },
    select: { id: true, email: true, name: true, isActive: true },
  });

  if (!user?.isActive) {
    return { ok: true };
  }

  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const recentCount = await countRecentResetTokens(user.id, hourAgo);
  if (recentCount >= MAX_REQUESTS_PER_HOUR) {
    return { ok: true };
  }

  const plainToken = generateResetToken();
  const tokenHash = hashResetToken(plainToken);
  const expiresAt = new Date(Date.now() + EXPIRE_MS);

  await createResetTokenRow({ userId: user.id, tokenHash, expiresAt });

  const resetUrl = `${appBaseUrl()}/reset-password?token=${encodeURIComponent(plainToken)}`;
  const displayName = user.name?.trim() || user.email.split("@")[0] || "there";

  if (isMailConfigured()) {
    const mail = await sendEmail({
      to: user.email,
      subject: "Reset your EmpHCM password",
      html: resetEmailHtml({ name: displayName, resetUrl }),
    });

    if (process.env.NODE_ENV !== "production") {
      console.log("[password-reset:dev]", {
        email: user.email,
        resetUrl,
        mailOk: mail.ok,
        mailError: mail.error,
      });
      return {
        ok: true,
        devResetUrl: resetUrl,
        emailSent: mail.ok,
        emailError: mail.error,
      };
    }

    if (mail.ok) {
      return { ok: true, emailSent: true };
    }

    console.error("[password-reset] email failed:", mail.error);
    return { ok: true, emailSent: false, emailError: mail.error };
  }

  if (process.env.NODE_ENV !== "production") {
    console.log("[password-reset:dev]", { email: user.email, resetUrl });
    return { ok: true, devResetUrl: resetUrl, emailSent: false };
  }

  return { ok: true, emailSent: false };
}

export async function resetPasswordWithToken(
  token: string,
  newPassword: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const normalized = token.trim();
  if (!normalized) {
    return {
      ok: false,
      error: "This reset link is invalid or has expired. Request a new one.",
    };
  }

  const tokenHash = hashResetToken(normalized);
  const now = new Date();

  const row = await findResetTokenRow(tokenHash);

  if (!row) {
    return {
      ok: false,
      error: "This reset link is invalid or has expired. Request a new one.",
    };
  }

  if (row.usedAt) {
    return {
      ok: false,
      error: "This reset link was already used. Request a new one.",
    };
  }

  const expiresAt = coerceDate(row.expiresAt);
  if (!expiresAt || expiresAt.getTime() <= now.getTime()) {
    return {
      ok: false,
      error: "This reset link has expired. Request a new one.",
    };
  }

  if (!row.isActive) {
    return {
      ok: false,
      error: "This account is inactive. Contact your administrator.",
    };
  }

  const hashed = await bcrypt.hash(newPassword, 12);

  await db.user.update({
    where: { id: row.userId },
    data: { password: hashed, mustChangePassword: false },
  });
  await markResetTokenUsed(row.id, row.userId, now);

  const user = await db.user.findUnique({
    where: { id: row.userId },
    select: { email: true },
  });
  if (user?.email) {
    await clearLoginFailures(user.email);
  }

  return { ok: true };
}
