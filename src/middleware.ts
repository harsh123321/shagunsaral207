import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Protected routes that require authentication
const protectedPaths = [
  "/dashboard",
  "/maintenance",
  "/finance",
  "/festivals",
  "/donations",
  "/blocks",
  "/announcements",
  "/rules",
  "/documents",
  "/complaints",
  "/events",
  "/profile",
  "/settings",
  "/admin",
];

export default auth((req: NextRequest & { auth: any }) => {
  const { pathname } = req.nextUrl;
  const session = req.auth;

  // Check if the path is protected
  const isProtected = protectedPaths.some((path) =>
    pathname.startsWith(path)
  );

  // Legacy committee URL redirect to admin login
  if (pathname === "/login/committee") {
    return NextResponse.redirect(new URL("/login/admin", req.url));
  }

  if (isProtected && !session) {
    if (pathname.startsWith("/dashboard/admin")) {
      const loginUrl = new URL("/login/admin", req.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Strict Admin path protection:
  // Normal residents MUST NOT access /dashboard/admin/* routes
  if (pathname.startsWith("/dashboard/admin")) {
    const isAuthorized =
      session?.user?.role === "SUPER_ADMIN" ||
      session?.user?.role === "COMMITTEE_MEMBER";

    if (!isAuthorized) {
      return NextResponse.redirect(
        new URL("/dashboard?error=unauthorized_admin_access", req.url)
      );
    }
  }

  // Note: We do NOT auto-redirect authenticated users away from /login or /login/admin.
  // The user explicitly requires the login pages to always prompt for credentials/password
  // when navigating to Login.

  return NextResponse.next();

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|public).*)",
  ],
};
