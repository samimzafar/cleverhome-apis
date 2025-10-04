// src/interfaces/http/dtos/get-profile.dto.ts
import { User } from "../../../domain/entities/user.entity";

interface AddressDto {
  id: string;
  userId: string;
  label: string;
  address_lookup?: string | null;
  street: string;
  unit?: string | null;
  city: string;
  postalCode: string;
  province: string;
  latitude: string;
  longitude: string;
  isDefault: boolean;
}

export class ProfileResponseDto {
  id!: string;
  email!: string;
  firstName?: string;
  lastName?: string;
  initialPlanChoice?: string;
  initialPlanType?: string | null;
  profileImage?: string;
  planType?: "yearly" | "monthly" | null;
  currentPlan?: string | null;
  profileImageUrl?: string | null;
  isVerified!: boolean;
  isPasswordSet!: boolean;
  createdAt!: Date;
  deviceToken?: string | null;
  deviceType?: "ios" | "android" | null;
  timezone?: string;
  defaultAddressId?: string | null;
  defaultAddress: AddressDto | null = null; // Changed back to single object

  static fromEntity(user: User, deviceToken?: string | null, deviceType?: "ios" | "android" | null): ProfileResponseDto {
    const dto = new ProfileResponseDto();
    dto.id = user.id;
    dto.email = user.email;
    dto.firstName = user.firstName;
    dto.lastName = user.lastName;
    dto.initialPlanChoice = user.initialPlanChoice;
    dto.initialPlanType = user.initialPlanType;
    dto.profileImage = user.profileImage;
    dto.planType = user.planType;
    dto.currentPlan = user.currentPlan;
    dto.profileImageUrl = null; // Will be set in controller
    dto.isVerified = user.isVerified;
    dto.isPasswordSet = user.isPasswordSet;
    dto.createdAt = user.createdAt || new Date();
    dto.deviceToken = deviceToken || null;
    dto.deviceType = deviceType || null;
    dto.timezone = user.timezone;
    dto.defaultAddressId = user.defaultAddressId || null;

    // Initialize defaultAddress as null
    dto.defaultAddress = null;

    return dto;
  }
}
