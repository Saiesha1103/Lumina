import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/server/auth/dal";
import { sniffImage, storage } from "@/server/storage";

/** Serves a stored file only to its owner (keys are `<userId>/<file>`). */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/files/[...key]">) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Not found", { status: 404 });

  const key = (await ctx.params).key.join("/");
  if (!key.startsWith(`${user.id}/`) || key.includes("..")) {
    return new NextResponse("Not found", { status: 404 });
  }

  const data = await storage().get(key);
  if (!data) return new NextResponse("Not found", { status: 404 });

  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": sniffImage(data)?.mime ?? "application/octet-stream",
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
