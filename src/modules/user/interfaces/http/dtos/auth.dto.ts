// src/modules/user/interfaces/dtos/auth.dto.ts
import { z } from "zod";
import { FCMTokenValidator } from "../../../../../utils/FcmValidation";

// Custom FCM token validator for Zod schemas
const fcmTokenValidator = z.string().refine(
  (token) => {
    // Allow empty/undefined (handled by optional)
    if (!token) return true;

    // Basic format validation or test token
    const isValidFormat = FCMTokenValidator.isValidTokenFormat(token);
    const isTestToken = FCMTokenValidator.isTestToken(token);

    return isValidFormat || isTestToken;
  },
  {
    message:
      "Invalid FCM token format. Token must be a valid Firebase Cloud Messaging token (152+ characters) or a test token.",
  }
);

// export const RefreshFcmTokenSchema = z.object({
//   deviceToken: z.string({
//     required_error: 'deviceToken field is required',
//     invalid_type_error: 'deviceToken must be a string'
//   }).min(1, 'Device token cannot be empty'),

//   deviceType: z.enum(['ios', 'android'], {
//     required_error: 'deviceType field is required',
//     invalid_type_error: 'deviceType must be either "ios" or "android"'
//   })
// });

export const RequestOtpSchema = z.object({
  email: z
    .string()
    .email("Invalid email address")
    .transform((e) => e.toLowerCase()),
  plan: z.enum(["free", "pro"], {
    required_error: "Plan is required",
    invalid_type_error: "Plan must be either free or pro",
  }),
  initialPlanType: z.string().optional().nullable(),
});

export const ForgotPassswordRequestOtpSchema = z.object({
  email: z
    .string()
    .email("Invalid email address")
    .transform((e) => e.toLowerCase()),
});


export const DeleteUserAccountSchema = z.object({
  // No body required - userId comes from JWT token
});


export const VerifyOtpSchema = z.object({
  email: z
    .string()
    .email("Invalid email address")
    .transform((e) => e.toLowerCase()),
  otp: z.string().length(4, "OTP must be 4 digits"),
});

export const SetPasswordSchema = z.object({
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .refine(
      (val) =>
        /[a-z]/.test(val) &&
        /[A-Z]/.test(val) &&
        /[0-9]/.test(val) &&
        /[\W_]/.test(val),
      {
        message:
          "Password must include uppercase, lowercase, number, and special character",
      }
    ),
});

//LoginSchema
export const LoginSchema = z.object({
  email: z
    .string()
    .email()
    .transform((e) => e.toLowerCase()),
  password: z.string(),
  deviceToken: z.string().optional(),
  deviceType: z.enum(["ios", "android"]).optional(),
  timezone: z.string().optional().default("America/Toronto"), // Add timezone field
});

// New schemas for token management
export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
  deviceToken: z.string().optional(),
  deviceType: z.enum(["ios", "android"]).optional(),
});

// Updated schema - making it completely optional
export const LogoutSchema = z
  .object({
    refreshToken: z.string().optional(),
  })
  .partial(); // Makes all properties optional

// Schema for listing and managing user sessions
export const SessionActionSchema = z.object({
  sessionId: z.string().uuid("Invalid session ID"),
});

// Schema for device info that can be optionally sent with auth requests
export const DeviceInfoSchema = z.object({
  deviceName: z.string().optional(),
  deviceModel: z.string().optional(),
  deviceOS: z.string().optional(),
  appVersion: z.string().optional(),
  deviceToken: z.string().optional(),
  deviceType: z.enum(["ios", "android"]).optional(),
});

// Combined schema for login with device info
export const LoginWithDeviceSchema = LoginSchema.merge(DeviceInfoSchema);

// Combined schema for refresh with device info
export const RefreshWithDeviceSchema =
  RefreshTokenSchema.merge(DeviceInfoSchema);

export const RequestDeleteOtpSchema = z.object({
  email: z
    .string()
    .email("Invalid email address")
    .transform((e) => e.toLowerCase()),
});

export const VerifyDeleteOtpSchema = z.object({
  email: z
    .string()
    .email("Invalid email address")
    .transform((e) => e.toLowerCase()),
  otp: z.string().length(4, "OTP must be 4 digits"),
});

export const UpdateEmailSchema = z.object({
  email: z
    .string()
    .email("Invalid email address")
    .transform((e) => e.toLowerCase()),
});
