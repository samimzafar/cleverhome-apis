import { z } from 'zod';

// Helper function to check password requirements
const validatePasswordRequirements = (password: string): boolean => {
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[\W_]/.test(password);
  
  return hasUppercase && hasLowercase && hasNumber && hasSpecial;
};

// Existing schemas...
export const RequestOtpSchema = z.object({
  email: z.string().email('Invalid email format'),
});

export const VerifyOtpSchema = z.object({
  email: z.string().email('Invalid email format'),
  otp: z.string().min(4, 'OTP must be at least 4 characters'),
});

export const SetPasswordSchema = z.object({
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .refine(
      (val) => validatePasswordRequirements(val),
      {
        message: 'Password must include uppercase, lowercase, number, and special character',
      }
    ),
});

export const LoginSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(1, 'Password is required'),
});

// New schema for forgot password reset
export const ForgotPasswordResetSchema = z.object({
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
);

export type ForgotPasswordResetInput = z.infer<typeof ForgotPasswordResetSchema>;