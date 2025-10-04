// src/interfaces/dtos/system.dto.ts
import { z } from 'zod';

export const createSystemSchema = z.object({
  name: z.string().min(1, 'Name is required'),
});

export const systemResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
  hasSubsystems: z.boolean() // Added the hasSubsystems field to the response schema
});

export type CreateSystemDTO = z.infer<typeof createSystemSchema>;
export type SystemResponseDTO = z.infer<typeof systemResponseSchema>;