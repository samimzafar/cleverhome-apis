import { z } from 'zod';

export const UpdateEmailSchema = z.object({
  email: z
    .string()
    .email('Please enter a valid email address')
    .min(1, 'Email is required')
    .max(255, 'Email must be less than 255 characters')
    .transform((email) => email.toLowerCase().trim()),
});

export type UpdateEmailDto = z.infer<typeof UpdateEmailSchema>;