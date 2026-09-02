/**
 * DB-backed login rate limit (shared across Next.js bundles / serverless).
 * 5 failures within WINDOW → lock for LOCK_MS. Cleared on success.
 */

import { db } from "./db";

const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60_000;
const WINDOW_MS = 15 * 60_000;

function isDbUnavailableError(error: unknown) {
  const msg = error instanceof Error ? error.message : String(error ?? "");
  return /Can't reach database server|ECONNREFUSED|connection.*(refused|failed)|database server/i.test(msg);
}

async function withDbFallback<T>(action: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (isDbUnavailableError(error)) {
      return fallback;
    }
    throw error;
  }
}

function key(email: string) {
  return email.trim().toLowerCase();
}

export async function getLoginLockStatus(email: string): Promise<{
  locked: boolean;
  retryAfterSec: number;
  failures: number;
}> {
  const k = key(email);
  if (!k) return { locked: false, retryAfterSec: 0, failures: 0 };

  const row = await withDbFallback(
    () => db.loginLockout.findUnique({ where: { email: k } }),
    null
  );
  if (!row) return { locked: false, retryAfterSec: 0, failures: 0 };

  const now = Date.now();
  if (row.lockedUntil && row.lockedUntil.getTime() > now) {
    return {
      locked: true,
      retryAfterSec: Math.ceil((row.lockedUntil.getTime() - now) / 1000),
      failures: row.failures,
    };
  }

  // Expired lock or stale window — clean up
  if (
    (row.lockedUntil && row.lockedUntil.getTime() <= now) ||
    (!row.lockedUntil && now - row.firstAt.getTime() > WINDOW_MS)
  ) {
    await db.loginLockout.delete({ where: { email: k } }).catch(() => undefined);
    return { locked: false, retryAfterSec: 0, failures: 0 };
  }

  return { locked: false, retryAfterSec: 0, failures: row.failures };
}

export async function recordLoginFailure(email: string): Promise<{
  locked: boolean;
  retryAfterSec: number;
}> {
  const k = key(email);
  if (!k) return { locked: false, retryAfterSec: 0 };

  const now = new Date();
  const existing = await withDbFallback(
    () => db.loginLockout.findUnique({ where: { email: k } }),
    null
  );

  // Still locked — keep reporting lock
  if (existing?.lockedUntil && existing.lockedUntil.getTime() > now.getTime()) {
    return {
      locked: true,
      retryAfterSec: Math.ceil(
        (existing.lockedUntil.getTime() - now.getTime()) / 1000
      ),
    };
  }

  const windowExpired =
    !existing ||
    (existing.lockedUntil && existing.lockedUntil.getTime() <= now.getTime()) ||
    now.getTime() - existing.firstAt.getTime() > WINDOW_MS;

  const failures = windowExpired ? 1 : existing.failures + 1;
  const lockedUntil =
    failures >= MAX_FAILURES ? new Date(now.getTime() + LOCK_MS) : null;

  await withDbFallback(
    () =>
      db.loginLockout.upsert({
        where: { email: k },
        create: {
          email: k,
          failures,
          firstAt: now,
          lockedUntil,
        },
        update: {
          failures,
          firstAt: windowExpired ? now : existing!.firstAt,
          lockedUntil,
        },
      }),
    undefined
  );

  return {
    locked: !!lockedUntil,
    retryAfterSec: lockedUntil
      ? Math.ceil((lockedUntil.getTime() - now.getTime()) / 1000)
      : 0,
  };
}

export async function clearLoginFailures(email: string) {
  const k = key(email);
  if (!k) return;
  await withDbFallback(
    () => db.loginLockout.delete({ where: { email: k } }),
    undefined
  ).catch(() => undefined);
}
