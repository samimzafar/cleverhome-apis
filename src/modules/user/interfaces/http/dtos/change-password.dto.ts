import { z } from 'zod';

// Helper function to check password requirements
const validatePasswordRequirements = (password: string): boolean => {
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[\W_]/.test(password);
  
  return hasUppercase && hasLowercase && hasNumber && hasSpecial;
};

export const ChangePasswordSchema = z.object({
  oldPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .refine(
      (val) => validatePasswordRequirements(val),
      {
        message: 'Password must include uppercase, lowercase, number, and special character',
      }
    ),
  confirmPassword: z.string().min(1, 'Password confirmation is required'),
}).refine(
  (data) => data.newPassword === data.confirmPassword,
  {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  }
).refine(
  (data) => data.oldPassword !== data.newPassword,
  {
    message: 'New password cannot be the same as your current password',
    path: ['newPassword'],
  }
);

export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;