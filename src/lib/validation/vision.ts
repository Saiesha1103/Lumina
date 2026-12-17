import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

/** "YYYY-MM-DD" from <input type="date">, or empty. */
const optionalDate = z
  .string()
  .trim()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      ctx.addIssue({ code: "custom", message: "Use a valid date" });
      return z.NEVER;
    }
    const d = new Date(`${v}T00:00:00.000Z`);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "Use a valid date" });
      return z.NEVER;
    }
    return d;
  });

const referenceUrl = z
  .string()
  .trim()
  .url("Use a full link starting with https://")
  .refine((u) => /^https?:\/\//i.test(u), "Only http(s) links are allowed")
  .max(500);

export const goalSchema = z.object({
  title: z.string().trim().min(1, "Give your goal a short title").max(120, "Keep the title under 120 characters"),
  description: optionalText(2000),
  targetDate: optionalDate,
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  currentSituation: optionalText(2000),
  desiredOutcome: optionalText(2000),
  motivation: optionalText(2000),
  /** Answers to the category's guided questions, keyed by question text. */
  guidedAnswers: z.record(z.string().max(300), z.string().trim().max(2000)).default({}),
  references: z.array(referenceUrl).max(12, "Add at most 12 links").default([]),
});

export type GoalInput = z.infer<typeof goalSchema>;

export const goalStatusSchema = z.enum(["ACTIVE", "ACHIEVED", "PAUSED", "ARCHIVED"]);

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Name your category").max(60),
  description: z.string().trim().max(200).default(""),
});

export const imageUrlSchema = z.object({
  url: referenceUrl,
  alt: z.string().trim().max(200).optional(),
});

/** Guided-question fields that map directly to goal columns instead of `guidedAnswers`. */
export const QUESTION_FIELD_MAP: Record<string, "desiredOutcome" | "motivation" | "currentSituation"> = {
  "What does your ideal situation look like?": "desiredOutcome",
  "Why is this important to you?": "motivation",
};

export const PRIORITY_LABEL = { LOW: "Gentle", MEDIUM: "Important", HIGH: "Top priority" } as const;
export const STATUS_LABEL = { DRAFT: "Draft", ACTIVE: "Active", ACHIEVED: "Achieved", PAUSED: "Paused", ARCHIVED: "Archived" } as const;

/** Simple entry: a goal is just its title, in the user's own words. */
export const goalTitleSchema = z.object({
  title: z.string().trim().min(1, "Write your goal").max(120, "Keep it under 120 characters"),
});
