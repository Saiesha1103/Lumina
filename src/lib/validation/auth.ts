import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address"));

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(128, "Use at most 128 characters")
  .regex(/[a-zA-Z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number");

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Tell us your name").max(80),
  email: emailSchema,
  password: passwordSchema,
  timezone: z.string().max(64).optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password"),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({
    token: z.string().min(20),
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "Passwords don't match",
  });

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password"),
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "Passwords don't match",
  });

export const accountSchema = z.object({
  name: z.string().trim().min(1).max(80),
  timezone: z.string().trim().min(1).max(64),
  planYear: z.coerce.number().int().min(2024).max(2100),
});

export const privacySchema = z.object({
  journalAiEnabled: z.boolean(),
  aiPersonalization: z.boolean(),
  shareMedicalWithAi: z.boolean(),
  weeklyJournalReminder: z.boolean(),
  emailNotifications: z.boolean(),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Enter your password"),
  confirmText: z.literal("DELETE", { error: 'Type DELETE to confirm' }),
});

/** Shape returned by every form server action. */
export type FormState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Echo of submitted non-secret fields so inputs keep their values after an error. */
  values?: Record<string, string>;
} | undefined;
