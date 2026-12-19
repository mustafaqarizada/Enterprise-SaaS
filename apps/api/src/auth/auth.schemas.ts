import { z } from 'zod';

const email = z.string().trim().toLowerCase().email().max(254);

// Length beats complexity rules; the upper bound stops absurd inputs from burning CPU.
const newPassword = z.string().min(12, 'Use at least 12 characters').max(128);

export const registerSchema = z.object({
  tenantName: z.string().trim().min(2).max(80),
  name: z.string().trim().min(1).max(100),
  email,
  password: newPassword,
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(128),
});

export const switchTenantSchema = z.object({
  tenantId: z.string().uuid(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type SwitchTenantInput = z.infer<typeof switchTenantSchema>;

/** A 6-digit authenticator code, or a recovery code such as "ab12c-d34ef". */
const mfaCode = z.string().trim().min(6).max(20);

export const mfaLoginSchema = z.object({ mfaToken: z.string().min(10).max(2000), code: mfaCode });
export const mfaEnableSchema = z.object({ code: mfaCode });
export const mfaDisableSchema = z.object({ password: z.string().min(1).max(128), code: mfaCode });
export const forgotPasswordSchema = z.object({ email });
export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  password: newPassword,
});
export const acceptInviteSchema = z.object({
  token: z.string().min(20).max(200),
  /** New users choose a name and password; existing users enter their current password. */
  name: z.string().trim().min(1).max(100).optional(),
  password: z.string().min(1).max(128),
});
export const createInvitationSchema = z.object({ email, roleId: z.string().uuid() });

export type MfaLoginInput = z.infer<typeof mfaLoginSchema>;
export type MfaEnableInput = z.infer<typeof mfaEnableSchema>;
export type MfaDisableInput = z.infer<typeof mfaDisableSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;
export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;
