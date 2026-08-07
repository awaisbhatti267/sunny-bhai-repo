import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";
import { pageRolesForPath } from "@/lib/rbac";

function isPublicPath(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/careers") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/register") ||
    pathname.startsWith("/api/careers") ||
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
    return NextResponse.next();
  }

  if (pathname.startsWith("/dashboard")) {
    if (!loggedIn) {
      const url = new URL("/login", req.nextUrl.origin);
      url.searchParams.set("callbackUrl", pathname);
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

export const config = {
  matcher: ["/dashboard/:path*", "/api/:path*"],
};
