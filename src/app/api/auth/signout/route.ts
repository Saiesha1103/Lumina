import { NextResponse, type NextRequest } from "next/server";
import { destroyCurrentSession } from "@/server/auth/session";

/** Clears the session (and cookie) then sends the user to the login page. */
export async function GET(request: NextRequest) {
  await destroyCurrentSession();
  return NextResponse.redirect(new URL("/login", request.url));
}
