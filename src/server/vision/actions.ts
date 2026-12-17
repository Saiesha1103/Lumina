"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/server/auth/dal";
import { AiError } from "@/server/ai/client";
import type { FormState } from "@/lib/validation/auth";
import { categorySchema, goalStatusSchema, goalTitleSchema } from "@/lib/validation/vision";
import * as vision from "./service";
import * as board from "./board";

function invalid(error: z.ZodError, formData: FormData): FormState {
  const values: Record<string, string> = {};
  for (const [k, v] of formData) if (typeof v === "string" && !k.startsWith("$")) values[k] = v;
  const fieldErrors = z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
  return { ok: false, fieldErrors: fieldErrors as Record<string, string[]>, message: fieldErrors.title?.[0] ?? "Please check the highlighted fields.", values };
}

function failure(e: unknown): FormState {
  if (e instanceof vision.VisionError || e instanceof AiError) return { ok: false, message: e.message };
  console.error("[vision] unexpected error", e);
  return { ok: false, message: "Something went wrong. Please try again." };
}

function revalidateVision() {
  revalidatePath("/vision", "layout");
  revalidatePath("/home");
}

export async function addGoalAction(categoryId: string, _: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = goalTitleSchema.safeParse({ title: formData.get("title") });
  if (!parsed.success) return invalid(parsed.error, formData);
  try {
    await vision.addGoal(user.id, user.planYear, categoryId, parsed.data.title);
  } catch (e) {
    return failure(e);
  }
  revalidateVision();
  return { ok: true };
}

export async function renameGoalAction(goalId: string, _: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = goalTitleSchema.safeParse({ title: formData.get("title") });
  if (!parsed.success) return invalid(parsed.error, formData);
  try {
    await vision.renameGoal(user.id, goalId, parsed.data.title);
  } catch (e) {
    return failure(e);
  }
  revalidateVision();
  return { ok: true, message: "Saved" };
}

export async function setGoalStatusAction(goalId: string, status: string) {
  const user = await requireUser();
  const parsed = goalStatusSchema.safeParse(status);
  if (!parsed.success) return;
  await vision.setGoalStatus(user.id, goalId, parsed.data);
  await board.rebuildBoard(user.id, user.planYear);
  revalidateVision();
}

export async function deleteGoalAction(goalId: string, options?: { stay?: boolean }) {
  const user = await requireUser();
  await vision.deleteGoal(user.id, goalId);
  await board.rebuildBoard(user.id, user.planYear);
  revalidateVision();
  if (!options?.stay) redirect("/vision?deleted=1");
}

export async function removeImageAction(imageId: string) {
  const user = await requireUser();
  await vision.removeGoalImage(user.id, imageId);
  await board.rebuildBoard(user.id, user.planYear);
  revalidateVision();
}

/** The main AI step: plans for every goal, images and the collage. */
export async function generateBoardAction(): Promise<FormState> {
  const user = await requireUser();
  try {
    await board.generateVisionBoard(user.id, user.planYear);
  } catch (e) {
    return failure(e);
  }
  revalidateVision();
  redirect("/vision/board");
}

/** New pictures from the same search phrases (no AI call). */
export async function refreshImagesAction(goalId: string | null): Promise<FormState> {
  const user = await requireUser();
  try {
    await board.refreshImages(user.id, user.planYear, goalId ?? undefined);
  } catch (e) {
    return failure(e);
  }
  revalidateVision();
  return { ok: true, message: "New pictures found" };
}

export async function createCategoryAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = categorySchema.safeParse({ name: formData.get("name"), description: formData.get("description") ?? "" });
  if (!parsed.success) return invalid(parsed.error, formData);
  try {
    await vision.createCustomCategory(user.id, parsed.data);
  } catch (e) {
    return failure(e);
  }
  revalidateVision();
  return { ok: true };
}

export async function deleteCategoryAction(categoryId: string) {
  const user = await requireUser();
  await vision.deleteCustomCategory(user.id, categoryId);
  await board.rebuildBoard(user.id, user.planYear);
  revalidateVision();
}

export async function continueToProfileAction(): Promise<FormState> {
  const user = await requireUser();
  try {
    await vision.completeVisionStep(user.id, user.planYear);
  } catch (e) {
    return failure(e);
  }
  revalidatePath("/", "layout");
  redirect("/profile");
}
