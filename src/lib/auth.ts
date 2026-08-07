import { cache } from "react";
import NextAuth from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { db } from "./db";
import bcrypt from "bcryptjs";

/** Re-check role/isActive from DB every 10 minutes (not every request). */
const JWT_REFRESH_MS = 10 * 60_000;

const nextAuth = NextAuth({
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
        const user = await db.user.findUnique({
          where: { email },
        });

        if (!user || !user.isActive) return null;

        const isValid = await bcrypt.compare(
          credentials.password as string,
          user.password
        );

        if (!isValid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          avatar: user.avatar,
          companyId: user.companyId,
        };
      },
    }),
  ],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const isLoggedIn = !!auth?.user;
      const isPublic =
        pathname === "/" ||
        pathname.startsWith("/login") ||
        pathname.startsWith("/register") ||
        pathname.startsWith("/careers") ||
        pathname.startsWith("/api/auth") ||
        pathname.startsWith("/api/register") ||
        pathname.startsWith("/api/careers");
      if (isPublic) return true;
      if (pathname.startsWith("/api/")) return true;
      if (pathname.startsWith("/dashboard")) return isLoggedIn;
      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role;
        token.avatar = (user as { avatar?: string }).avatar;
        token.companyId =
          (user as { companyId?: string | null }).companyId ?? null;
        token.lastChecked = Date.now();
        delete token.error;
        return token;
      }

      const last = typeof token.lastChecked === "number" ? token.lastChecked : 0;
      const due = Date.now() - last > JWT_REFRESH_MS;

      if (token.id && due) {
        const dbUser = await db.user.findUnique({
          where: { id: token.id as string },
          select: {
            role: true,
            companyId: true,
            isActive: true,
            avatar: true,
          },
        });

        if (!dbUser || !dbUser.isActive) {
          return { ...token, error: "inactive", lastChecked: Date.now() };
        }

        token.role = dbUser.role;
        token.companyId = dbUser.companyId;
        token.avatar = dbUser.avatar;
        token.lastChecked = Date.now();
        delete token.error;
      }

      return token;
    },
    async session({ session, token }) {
      if (token.error === "inactive" || !token.id) {
        return { ...session, user: { ...session.user, id: "", email: "" } };
      }
      if (token) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
        session.user.avatar = token.avatar as string;
        session.user.companyId = (token.companyId as string | null) ?? null;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt" },
});

export const { handlers, signIn, signOut } = nextAuth;

/** Deduped per React request — layout + pages + getTenant share one session read. */
export const auth = cache(nextAuth.auth);