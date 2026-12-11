import { z } from "zod";

export const nameSchema = z
  .string()
  .trim()
  .min(2, "Enter the full name")
  .max(100, "Name must be under 100 characters");
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address")
  .max(255, "Email is too long");
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be under 72 characters");
export const phoneSchema = z
  .string()
  .trim()
  .max(30, "Phone number is too long")
  .regex(/^[0-9+\-() ]*$/, "Phone can contain digits, spaces and + - ( ) only");

export const newAccountSchema = z.object({
  full_name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  phone: phoneSchema.optional(),
  role: z.enum(["trainer", "student"]),
});

export const firstAdminSchema = z.object({
  full_name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});

export const updateAccountSchema = z.object({
  id: z.string().uuid(),
  full_name: nameSchema,
  phone: phoneSchema.optional(),
  password: passwordSchema.optional(),
});

/** First validation message of a failed parse, for showing next to a form. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the form.";
}
