import type { NextAuthConfig } from "next-auth";

/**
 * Edge-safe Auth.js config for middleware.
 * Must NOT import Prisma, bcrypt, or Node-only modules.
 */
export const authConfig = {
  providers: [],
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt" },
  trustHost: true,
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
        pathname.startsWith("/api/careers") ||
        pathname === "/api/health";
      if (isPublic) return true;
      if (pathname.startsWith("/api/")) return true;
      if (pathname.startsWith("/dashboard")) return isLoggedIn;
      return true;
    },
    async jwt({ token, user }) {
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
      }
      return token;
    },
    async session({ session, token }) {
      if (token.error === "inactive" || !token.id) {
        return { ...session, user: { ...session.user, id: "", email: "" } };
      }
      session.user.id = token.id as string;
      session.user.role = token.role as string;
      session.user.avatar = token.avatar as string;
      session.user.companyId = (token.companyId as string | null) ?? null;
      session.user.companyName = (token.companyName as string | null) ?? null;
      session.user.companyLogo = (token.companyLogo as string | null) ?? null;
      session.user.mustChangePassword = !!token.mustChangePassword;
      return session;
    },
  },
} satisfies NextAuthConfig;
