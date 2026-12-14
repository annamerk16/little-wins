// Private-route helper (docs/specs/authentication/sign-in.md). Not an
// authorization gate: the (private) layout and every API route still verify
// the session on the server. This only (1) tells that layout which page was
// requested, so login can return there, and (2) sends visitors with no
// session cookie to login on in-app navigations, which re-render pages but
// not the shared layout.
import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIES = ["better-auth.session_token", "__Secure-better-auth.session_token"];

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (!SESSION_COOKIES.some((name) => request.cookies.has(name))) {
    const login = new URL("/login", request.url);
    login.searchParams.set("returnTo", path);
    return NextResponse.redirect(login);
  }
  const headers = new Headers(request.headers);
  headers.set("x-return-path", path);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/", "/timeline", "/map", "/profile", "/friends", "/sandbox/:path*"],
};
