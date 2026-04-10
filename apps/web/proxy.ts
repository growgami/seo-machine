import { type NextRequest, NextResponse } from "next/server";

import {
  isValidSimpleAuthToken,
  SIMPLE_AUTH_COOKIE,
} from "@/lib/auth/simple-auth";

const PUBLIC_PATHS = new Set(["/login", "/api/health", "/api/auth"]);

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.has(pathname)) return true;
  for (const p of PUBLIC_PATHS) {
    if (pathname.startsWith(`${p}/`)) return true;
  }
  if (pathname.startsWith("/api/simple-auth/")) return true;
  if (pathname.startsWith("/api/axiom")) return true;
  return false;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const authCookie = request.cookies.get(SIMPLE_AUTH_COOKIE)?.value;

  const isValid = isValidSimpleAuthToken(authCookie);

  if (!isValid) {
    if (
      !process.env.SIMPLE_AUTH_TOKEN &&
      process.env.NODE_ENV !== "production"
    ) {
      // Dev: allow through if token env var not configured
      return NextResponse.next();
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
