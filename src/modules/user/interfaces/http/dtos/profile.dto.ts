import { z } from 'zod';

// Helper function to capitalize the first letter of each word
const capitalizeFirstLetter = (str: string): string => {
  return str
    .trim()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

// Allowed image file extensions
const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

export const ProfileUpdateSchema = z.object({
  firstName: z
    .string()
    .min(2, 'First name must be at least 2 characters')
    .max(50, 'First name must be less than 50 characters')
    .regex(
      /^[A-Za-z ]+$/,
      'First name can only contain letters and spaces'
    )
    .transform(capitalizeFirstLetter)
    .optional(),
  
  lastName: z
    .string()
    .min(2, 'Last name must be at least 2 characters')
    .max(50, 'Last name must be less than 50 characters')
    .regex(
      /^[A-Za-z ]+$/,
      'Last name can only contain letters and spaces'
    )
    .transform(capitalizeFirstLetter)
    .optional(),
    
  profileImage: z
    .any()
    .refine(
      (file) => {
        // If no file is provided, it's valid (optional)
        if (!file) return true;
        
        // Check if it's a File object
        if (!(file instanceof File)) return false;
        
        // Check file size
        if (file.size > MAX_FILE_SIZE) return false;
        
        // Check file extension
        const ext = '.' + file.name.split('.').pop()?.toLowerCase();
        return ALLOWED_IMAGE_EXTENSIONS.includes(ext);
      },
      {
        message: `Profile image must be a valid file (${ALLOWED_IMAGE_EXTENSIONS.join(', ')}) and less than ${MAX_FILE_SIZE / (1024 * 1024)}MB`
      }
    )
    .optional()
});

export type ProfileUpdateInput = z.infer<typeof ProfileUpdateSchema>;