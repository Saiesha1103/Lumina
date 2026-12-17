import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic routing only: checks for the presence of the session cookie.
 * Real authorisation happens in the data access layer (src/server/auth/dal.ts).
 */
const SESSION_COOKIE = "lumina_session";
const AUTH_PAGES = ["/login", "/register", "/forgot-password", "/reset-password"];
const PUBLIC_PAGES = ["/", ...AUTH_PAGES];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);

  if (!hasSession && !PUBLIC_PAGES.includes(pathname)) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (hasSession && (pathname === "/login" || pathname === "/register")) {
    return NextResponse.redirect(new URL("/home", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|uploads|images|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
