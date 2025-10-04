import { z } from 'zod';

// DTOs for responses
export interface SystemResponseDto {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubSystemResponseDto {
  id: string;
  name: string;
  systemId: string;
  createdAt: string;
  updatedAt: string;
}

export interface AddressResponseDto {
  id: string;
  label: string;
  street: string;
  unit?: string;
  city: string;
  postalCode: string;
  province: string;
  latitude?: string;
  longitude?: string;
}

export interface UserSelectedSystemResponseDto {
  id: string;
  userId: string;
  systemId: string;
  subSystemId?: string;
  addressId: string;
  system?: SystemResponseDto;
  subSystem?: SubSystemResponseDto;
  address?: AddressResponseDto;
  createdAt: string;
  updatedAt: string;
}

// DTO for uniquely populated systems and subsystems
export interface UserSelectedSystemsGroupedResponseDto {
  // Array of unique systems
  systems: SystemResponseDto[];
  // Array of unique subsystems
  subsystems: SubSystemResponseDto[];
}

// ✅ NEW: Enhanced task filter metadata DTO
export interface TaskFilterMetadataDto {
  status: string;
  totalTasks: number;
  excludeSkippedTasks: boolean;
  note: string;
}

// ✅ UPDATED: Enhanced response DTO with override filtering info
export interface UserSelectedSystemsWithTasksResponseDto {
  systems: any[];
  tasks: any[];
  taskFilter: TaskFilterMetadataDto;
  addresses?: AddressResponseDto[];
  user?: any;
}

// Schema for creating a UserSelectedSystem
export const createUserSelectedSystemSchema = z.object({
  systemId: z.string(),
  subSystemId: z.string().optional(),
  addressId: z.string()
});

// ✅ UPDATED: Enhanced schema for querying UserSelectedSystems with SKIP override filtering
export const getUserSelectedSystemsQuerySchema = z.object({
  addressId: z.string(),
  includeAddress: z.string().optional(),
  includeUser: z.string().optional(),
  // Task status filtering
  taskStatus: z.enum(['PENDING', 'OVERDUE', 'ALL']).optional().default('PENDING'),
  // ✅ NEW: Option to exclude tasks with SKIP overrides (default: true)
  excludeSkippedTasks: z.string().optional().default('true')
});

