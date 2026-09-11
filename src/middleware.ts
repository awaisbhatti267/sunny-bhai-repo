import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";
import { pageRolesForPath } from "@/lib/rbac";

/** Edge-only auth — no Prisma / bcrypt (see auth.config.ts). */
const { auth } = NextAuth(authConfig);

function isPublicPath(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname.startsWith("/demo") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/careers") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/register") ||
    pathname.startsWith("/api/careers") ||
    pathname.startsWith("/api/leads") ||
    pathname.startsWith("/api/chat/landing") ||
    pathname === "/api/health"
  );
}

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const userId = req.auth?.user?.id;
  const loggedIn = !!userId;

  if (isPublicPath(pathname)) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    if (!loggedIn) {
      return NextResponse.json(
        { error: "Unauthorized", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }
    const mustChange = !!(req.auth?.user as { mustChangePassword?: boolean } | undefined)
      ?.mustChangePassword;
    if (
      mustChange &&
      !pathname.startsWith("/api/auth/change-password") &&
      !pathname.startsWith("/api/auth/")
    ) {
      return NextResponse.json(
        {
          error: "Password change required before using the API",
          code: "FORBIDDEN",
        },
        { status: 403 }
      );
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/dashboard")) {
    if (!loggedIn) {
      const url = new URL("/login", req.nextUrl.origin);
      url.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(url);
    }

    const mustChange = !!(req.auth?.user as { mustChangePassword?: boolean } | undefined)
      ?.mustChangePassword;
    if (
      mustChange &&
      !pathname.startsWith("/dashboard/settings")
    ) {
      const url = new URL("/dashboard/settings", req.nextUrl.origin);
      url.searchParams.set("forcePassword", "1");
      return NextResponse.redirect(url);
    }

    const role = req.auth?.user?.role ?? "";
    const allowed = pageRolesForPath(pathname);
    if (allowed && !allowed.includes(role)) {
      return NextResponse.redirect(new URL("/dashboard", req.nextUrl.origin));
    }
  }

  return NextResponse.next();
});

/**
 * Never run Auth.js middleware on `/api/auth/*`.
 * The edge `auth()` wrapper rewrites AUTH_URL and clones `NextResponse.next()`,
 * which makes Next.js 16 serve a 404 HTML page for `/api/auth/session`
 * (SessionProvider then fails with Unexpected token '<').
 */
export const config = {
  matcher: ["/dashboard/:path*", "/api/((?!auth(?:/|$)).*)"],
};
