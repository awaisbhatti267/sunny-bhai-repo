import { cache } from "react";
import NextAuth from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { CredentialsSignin } from "next-auth";
import { authConfig } from "./auth.config";
import { db } from "./db";
import bcrypt from "bcryptjs";
import {
  clearLoginFailures,
  getLoginLockStatus,
  recordLoginFailure,
} from "./login-rate-limit";

/** Re-check role/isActive/company branding from DB every 10 minutes (Node only). */
const JWT_REFRESH_MS = 10 * 60_000;

const nextAuth = NextAuth({
  ...authConfig,
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const email = String(credentials.email).trim().toLowerCase();
        const lock = await getLoginLockStatus(email);
        if (lock.locked) {
          const err = new CredentialsSignin(
            `Too many failed attempts. Try again in ${lock.retryAfterSec}s.`
          );
          err.code = "locked";
          throw err;
        }

        const user = await db.user.findUnique({
          where: { email },
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            avatar: true,
            companyId: true,
            password: true,
            isActive: true,
            mustChangePassword: true,
            company: { select: { name: true, logo: true } },
          },
        });

        if (!user || !user.isActive) {
          await recordLoginFailure(email);
          return null;
        }

        const isValid = await bcrypt.compare(
          credentials.password as string,
          user.password
        );

        if (!isValid) {
          const after = await recordLoginFailure(email);
          if (after.locked) {
            const err = new CredentialsSignin(
              `Too many failed attempts. Try again in ${after.retryAfterSec}s.`
            );
            err.code = "locked";
            throw err;
          }
          return null;
        }

        await clearLoginFailures(email);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          avatar: user.avatar,
          companyId: user.companyId,
          companyName: user.company?.name ?? null,
          companyLogo: user.company?.logo ?? null,
          mustChangePassword: user.mustChangePassword,
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.avatar = user.avatar ?? undefined;
        token.companyId = user.companyId ?? null;
        token.companyName = user.companyName ?? null;
        token.companyLogo = user.companyLogo ?? null;
        token.mustChangePassword = !!user.mustChangePassword;
        token.lastChecked = Date.now();
        delete token.error;
        
        // Warn if role is invalid/missing (will default to EMPLOYEE in sidebar)
        if (!user.role || typeof user.role !== "string") {
          console.warn(
            `[auth] User ${user.id} has invalid role: ${JSON.stringify(user.role)}. Sidebar will default to EMPLOYEE permissions.`
          );
        }
        
        return token;
      }

      if (process.env.NEXT_RUNTIME === "edge") {
        return token;
      }

      const last = typeof token.lastChecked === "number" ? token.lastChecked : 0;
      const lastAvatar =
        typeof token.lastAvatarChecked === "number"
          ? (token.lastAvatarChecked as number)
          : 0;
      /** Session.update() after settings/logo save — refresh branding immediately */
      const forceRefresh = trigger === "update";
      const due = forceRefresh || Date.now() - last > JWT_REFRESH_MS;
      const avatarDue = forceRefresh || Date.now() - lastAvatar > 5 * 60_000;

      if (token.id && (due || avatarDue)) {
        try {
          const dbUser = await db.user.findUnique({
            where: { id: token.id as string },
            select: {
              role: true,
              companyId: true,
              isActive: true,
              avatar: true,
              mustChangePassword: true,
              company: { select: { name: true, logo: true } },
            },
          });

          if (!dbUser || !dbUser.isActive) {
            return { ...token, error: "inactive", lastChecked: Date.now() };
          }

          token.avatar = dbUser.avatar ?? undefined;
          token.mustChangePassword = dbUser.mustChangePassword;
          token.lastAvatarChecked = Date.now();
          // Keep sidebar logo in sync even on short avatar polls
          token.companyName = dbUser.company?.name ?? null;
          token.companyLogo = dbUser.company?.logo ?? null;
          if (due) {
            token.role = dbUser.role;
            token.companyId = dbUser.companyId;
            token.lastChecked = Date.now();
          }
          delete token.error;
        } catch (err) {
          // Pool timeouts / transient DB errors must NOT invalidate the session.
          // Keep existing JWT claims and retry refresh later.
          console.warn(
            "[auth] jwt refresh skipped (DB unavailable):",
            err instanceof Error ? err.message : err
          );
          // Push lastChecked forward a bit so we don't hammer a sick pool every request
          token.lastChecked = Date.now() - JWT_REFRESH_MS + 60_000;
          token.lastAvatarChecked = Date.now() - 30_000;
        }
      }

      return token;
    },
  },
});

export const { handlers, signIn, signOut } = nextAuth;

/** Deduped per React request — layout + pages + getTenant share one session read. */
export const auth = cache(nextAuth.auth);
