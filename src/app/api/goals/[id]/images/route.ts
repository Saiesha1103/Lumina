import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/server/auth/dal";
import { MAX_IMAGE_BYTES } from "@/server/storage";
import { addUploadedImage, VisionError } from "@/server/vision/service";

/**
 * POST multipart/form-data { file, alt? } → attaches an uploaded image to the user's goal.
 * A route handler (not a server action) so larger files aren't limited by the action body
 * cap, and so the future Android app can call it directly.
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/goals/[id]/images">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  // Same-origin check (CSRF): browsers always send Origin on cross-site POSTs.
  // Compare with the Host the browser used (works behind proxies, unlike nextUrl.origin).
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let originHost: string | null = null;
  try {
    originHost = origin ? new URL(origin).host : null;
  } catch {
    originHost = "invalid";
  }
  if (originHost && originHost !== host) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_IMAGE_BYTES + 64 * 1024) {
    return NextResponse.json({ error: "Images must be 5 MB or smaller" }, { status: 413 });
  }

  const { id } = await ctx.params;
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Send the image as form data" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image to upload" }, { status: 400 });

  try {
    const alt = typeof form.get("alt") === "string" ? String(form.get("alt")).slice(0, 200) : undefined;
    const image = await addUploadedImage(user.id, id, Buffer.from(await file.arrayBuffer()), alt);
    revalidatePath(`/vision/goals/${id}`);
    revalidatePath("/vision", "layout");
    return NextResponse.json({ image }, { status: 201 });
  } catch (e) {
    if (e instanceof VisionError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("[upload] failed", e);
    return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 500 });
  }
}
