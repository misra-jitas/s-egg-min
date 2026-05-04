import { z } from "zod";

import { authConfig } from "./config";

// A short, illustrative blocklist. Production projects should layer a real
// breach-database check (e.g. HaveIBeenPwned k-anonymity API) on top.
const OBVIOUS_WEAK_PASSWORDS = new Set([
  "password1234",
  "Password1234",
  "Qwerty123456",
  "Welcome12345",
  "Admin1234567",
  "Letmein12345",
]);

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Email is required.")
  .max(254, "Email is too long.")
  .email("Enter a valid email address.");

export const passwordSchema = z
  .string()
  .min(authConfig.password.minLength, `Password must be at least ${authConfig.password.minLength} characters.`)
  .max(authConfig.password.maxLength, `Password is too long.`)
  .refine(
    (v) => !authConfig.password.requireUppercase || /[A-Z]/.test(v),
    "Password must include an uppercase letter.",
  )
  .refine(
    (v) => !authConfig.password.requireLowercase || /[a-z]/.test(v),
    "Password must include a lowercase letter.",
  )
  .refine(
    (v) => !authConfig.password.requireDigit || /\d/.test(v),
    "Password must include a digit.",
  )
  .refine(
    (v) => !OBVIOUS_WEAK_PASSWORDS.has(v),
    "That password is too common. Choose another.",
  );

// Honeypot: a hidden field bots tend to fill. Real users leave it empty.
const honeypotSchema = z.string().max(0).optional().default("");

// Turnstile token from the widget. May be empty if Turnstile is not
// configured — the server-side verifier handles the missing-secret case.
const turnstileSchema = z.string().max(2048).optional().default("");

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required.").max(authConfig.password.maxLength),
  next: z.string().max(2048).optional().default(""),
  hp: honeypotSchema,
});
export type SignInInput = z.infer<typeof signInSchema>;

export const signUpSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Please confirm your password."),
    fullName: z.string().trim().min(1, "Please enter your name.").max(120),
    next: z.string().max(2048).optional().default(""),
    hp: honeypotSchema,
    turnstile: turnstileSchema,
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  })
  .refine((d) => d.password.toLowerCase() !== d.email.toLowerCase(), {
    path: ["password"],
    message: "Password must not equal your email.",
  });
export type SignUpInput = z.infer<typeof signUpSchema>;

export const forgotPasswordSchema = z.object({
  email: emailSchema,
  hp: honeypotSchema,
  turnstile: turnstileSchema,
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const magicLinkSchema = z.object({
  email: emailSchema,
  next: z.string().max(2048).optional().default(""),
  hp: honeypotSchema,
  turnstile: turnstileSchema,
});
export type MagicLinkInput = z.infer<typeof magicLinkSchema>;

export const resendVerificationSchema = z.object({
  email: emailSchema,
  hp: honeypotSchema,
});
export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;
