import { z } from "zod";
import { authConfig } from "./config";

const emailSchema = z.string().trim().toLowerCase().email();

const passwordBase = z
  .string()
  .min(authConfig.password.minLength, "Password is too short.");

const strongPassword = z
  .string()
  .min(authConfig.password.minLengthAdmin, "Password must be at least 12 characters.")
  .refine((p) => /[a-z]/.test(p) && /[A-Z]/.test(p), {
    message: "Password must include both upper and lower case letters.",
  })
  .refine((p) => /\d/.test(p), { message: "Password must include a digit." });

export const signInSchema = z.object({
  email: emailSchema,
  password: passwordBase,
  hp: z.string().optional(),               // honeypot
  turnstile: z.string().optional(),
  next: z.string().optional(),
});

export const signOutSchema = z.object({}).optional();

export const forgotPasswordSchema = z.object({
  email: emailSchema,
  hp: z.string().optional(),
  turnstile: z.string().optional(),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(8),
    password: strongPassword,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "Passwords do not match.",
  });

export const addUserSchema = z.object({
  email: emailSchema,
  password: passwordBase,
  role: z.enum(["user", "admin"]),
  full_name: z.string().trim().optional(),
});

export const setRoleSchema = z.object({
  user_id: z.string().min(1),
  role: z.enum(["user", "admin"]),
});

export const toggleDisableSchema = z.object({
  user_id: z.string().min(1),
});

export const noteCreateSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(200),
  body: z.string().trim().max(20000).default(""),
});

export const noteUpdateSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1, "Title is required.").max(200),
  body: z.string().trim().max(20000).default(""),
});

export const noteDeleteSchema = z.object({
  id: z.string().min(1),
});

export type SignInInput = z.infer<typeof signInSchema>;
export type AddUserInput = z.infer<typeof addUserSchema>;
export type NoteCreateInput = z.infer<typeof noteCreateSchema>;
export type NoteUpdateInput = z.infer<typeof noteUpdateSchema>;
