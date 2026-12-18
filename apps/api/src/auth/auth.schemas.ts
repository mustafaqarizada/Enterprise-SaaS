import { z } from 'zod';

const email = z.string().trim().toLowerCase().email().max(254);

export const registerSchema = z.object({
  tenantName: z.string().trim().min(2).max(80),
  name: z.string().trim().min(1).max(100),
  email,
  // Length beats complexity rules; the upper bound stops absurd inputs from burning CPU.
  password: z.string().min(12, 'Use at least 12 characters').max(128),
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
