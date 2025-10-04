// src/interfaces/http/dtos/address.dto.ts
import { z } from 'zod';
import { AddressEntity } from '../../../domain/entities/address.entity';

// Create Address DTO
export const createAddressSchema = z.object({
  label: z.string().min(1, "Label is required"),
  address_lookup: z.string().optional(),
  street: z.string().min(1, "Street is required"),
  unit: z.string().optional(),
  city: z.string().min(1, "City is required"),
  postalCode: z.string().min(1, "Postal code is required"),
  province: z.string().min(1, "Province is required"),
  latitude: z.string().optional(),
  longitude: z.string().optional(),
  isDefault: z.boolean().optional(),
});

// Update Address DTO
export const updateAddressSchema = z.object({
  label: z.string().min(1, "Label is required").optional(),
  address_lookup: z.string().optional(),
  street: z.string().min(1, "Street is required").optional(),
  unit: z.string().optional(),
  city: z.string().min(1, "City is required").optional(),
  postalCode: z.string().min(1, "Postal code is required").optional(),
  province: z.string().min(1, "Province is required").optional(),
  latitude: z.string().optional(),
  longitude: z.string().optional(),
  isDefault: z.boolean().optional(),

});

// Address DTO for responses
export class AddressDto {
  id!: string;
  userId!: string;
  label!: string;
  address_lookup?: string;
  street!: string;
  unit?: string;
  city!: string;
  postalCode!: string;
  province!: string;
  latitude?: string;
  longitude?: string;
  isDefault!: boolean;

  static fromEntity(entity: AddressEntity): AddressDto {
    const dto = new AddressDto();
    dto.id = entity.id!;
    dto.userId = entity.userId;
    dto.label = entity.label;
    dto.address_lookup = entity.address_lookup ?? undefined;
    dto.street = entity.street;
    dto.unit = entity.unit ?? undefined;
    dto.city = entity.city;
    dto.postalCode = entity.postalCode;
    dto.province = entity.province;
    dto.latitude = entity.latitude ?? undefined;
    dto.longitude = entity.longitude ?? undefined;
    return dto;
  }
}