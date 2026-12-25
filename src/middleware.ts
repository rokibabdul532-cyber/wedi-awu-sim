import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { canAccessRoute, ROLE_COOKIE_NAME } from "@/lib/rbac";

const PROTECTED_ADMIN_ONLY_PATHS = [
  "/",
  "/keuangan",
  "/karyawan",
  "/desa",
  "/pengaturan",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/login") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const roleCookie = request.cookies.get(ROLE_COOKIE_NAME)?.value;

  // Jika pengguna login sebagai kasir dan mencoba membuka rute khusus admin
  if (roleCookie === "kasir") {
    const isAdminRoute =
      PROTECTED_ADMIN_ONLY_PATHS.some(
        (p) => pathname === p || (p !== "/" && pathname.startsWith(`${p}/`))
      ) || !canAccessRoute("kasir", pathname);

    if (isAdminRoute) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/loket";
      redirectUrl.searchParams.set("denied", "1");
      return NextResponse.redirect(redirectUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.svg|.*\\..*).*)"],
};
