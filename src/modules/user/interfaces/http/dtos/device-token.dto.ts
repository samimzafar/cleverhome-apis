import { z } from "zod";

// Request DTO for updating device token
export const UpdateDeviceTokenDto = z.object({
  deviceToken: z.string().min(1, "Device token is required"),
  deviceType: z.enum(["ios", "android"], {
    required_error: "Device type is required",
    invalid_type_error: "Device type must be either ios or android",
  }),
});

// Response DTO for getting device token
export interface DeviceTokenResponseDto {
  success: boolean;
  data: {
    deviceToken: string | null;
    deviceType: "ios" | "android" | null;
  };
}

// Response DTO for device token operations
export interface DeviceTokenOperationResponseDto {
  success: boolean;
  message: string;
}

export type UpdateDeviceTokenRequest = z.infer<typeof UpdateDeviceTokenDto>;
