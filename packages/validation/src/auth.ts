import { z } from "zod";

export const email = z
  .string()
  .trim()
  .min(1, "Enter your e-mail address")
  .max(254, "E-mail address is too long")
  .pipe(z.email("Enter a valid e-mail address"))
  .transform((value) => value.toLowerCase());

/** Accepts 0903-456-1234, 0903 456 1234, 09034561234 or +234 903 456 1234. */
export function normalizeNigerianPhone(input: string): string | null {
  const digits = input.replace(/[\s\-().]/g, "");
  const match = /^(?:\+?234|0)([789][01]\d{8})$/.exec(digits);
  return match?.[1] ? `+234${match[1]}` : null;
}

const phone = z
  .string()
  .trim()
  .min(1, "Enter your phone number")
  .transform((value, ctx) => {
    const normalized = normalizeNigerianPhone(value);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: "Enter a valid Nigerian phone number" });
      return z.NEVER;
    }
    return normalized;
  });

export const PASSWORD_MIN_LENGTH = 8;

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password"),
  remember: z.boolean().default(false),
});
export type LoginInput = z.input<typeof loginSchema>;

const fullName = z.string().trim().min(2, "Enter your full name").max(120, "Name is too long");

const newPassword = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(128, "Password is too long");

export const registerSchema = z
  .object({
    fullName,
    email,
    phone,
    password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
      .max(128, "Password is too long"),
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });
export type RegisterInput = z.input<typeof registerSchema>;
export type RegisterData = z.output<typeof registerSchema>;

/**
 * Step 1 of retailer sign-up: no name yet (the contact person is asked in the business step),
 * and the terms must be accepted.
 */
export const retailerAccountSchema = z
  .object({
    email,
    phone,
    password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
      .max(128, "Password is too long"),
    confirmPassword: z.string().min(1, "Confirm your password"),
    agree: z.literal(true, { error: "Please accept the Terms of Use and Privacy Policy" }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });
export type RetailerAccountInput = z.input<typeof retailerAccountSchema>;
export type RetailerAccountData = z.output<typeof retailerAccountSchema>;

/** The 6-digit e-mailed code. */
export const OTP_LENGTH = 6;
export const otpSchema = z
  .string()
  .trim()
  .regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), `Enter the ${OTP_LENGTH}-digit code`);

/** What a signed-in person can change about themselves. */
export const profileSchema = z.object({ fullName, phone });
export type ProfileInput = z.input<typeof profileSchema>;
export type ProfileData = z.output<typeof profileSchema>;

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordInput = z.input<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({ password: newPassword, confirmPassword: z.string().min(1, "Confirm your password") })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });
export type ResetPasswordInput = z.input<typeof resetPasswordSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    password: newPassword,
    confirmPassword: z.string().min(1, "Confirm your new password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  })
  .refine((data) => data.password !== data.currentPassword, {
    path: ["password"],
    message: "Choose a password different from your current one",
  });
export type ChangePasswordInput = z.input<typeof changePasswordSchema>;

export const REPORT_KINDS = [
  { value: "suspected_fake", label: "I think it's fake" },
  { value: "tampered_seal", label: "The seal looks tampered with" },
  { value: "wrong_details", label: "The details don't match the product" },
  { value: "expired_on_sale", label: "It's expired but still on sale" },
  { value: "other", label: "Something else" },
] as const;

export const reportSchema = z
  .object({
    kind: z.enum(REPORT_KINDS.map((k) => k.value) as [string, ...string[]], { error: "Choose what's wrong" }),
    code: z.string().trim().max(64, "That code is too long"),
    place: z.string().trim().max(200, "Keep this under 200 characters"),
    details: z.string().trim().max(1000, "Keep this under 1,000 characters"),
  })
  .refine((data) => data.code !== "" || data.place !== "" || data.details !== "", {
    path: ["details"],
    message: "Tell us a little: the code, where you bought it, or what you noticed",
  });
export type ReportInput = z.input<typeof reportSchema>;
export type ReportData = z.output<typeof reportSchema>;

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Enter your password"),
  confirmation: z
    .string()
    .trim()
    .refine((value) => value.toUpperCase() === "DELETE", { message: "Type DELETE to confirm" }),
});
export type DeleteAccountInput = z.input<typeof deleteAccountSchema>;
