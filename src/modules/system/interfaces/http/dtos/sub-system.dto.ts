// src/interfaces/dtos/subsystem.dto.ts
import { z } from 'zod';

export const createSubSystemSchema = z.object({
  name: z.string().min(1, 'Name is required'),
});

export const createSubSystemWithSystemIdSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  systemId: z.string().uuid('Invalid system ID'),
});

export const subSystemResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  systemId: z.string().uuid(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type CreateSubSystemDTO = z.infer<typeof createSubSystemSchema>;
export type SubSystemResponseDTO = z.infer<typeof subSystemResponseSchema>;
