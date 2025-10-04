// src/modules/user/application/login-user.usecase.ts
import { prisma } from "../../../../../config/Prisma/prisma";
import bcrypt from "bcryptjs";
import {
  signAccessToken,
  signRefreshToken,
  getTokenExpiry,
} from "../../../../../config/Jwt/jwt";
import { IRefreshTokenRepository } from "../../../domain/repositories/refresh-token.repository";
import { AddressRepository } from "../../../domain/repositories/address.repository";
import { Request } from "express";
import { generatePresignedUrlFromKey } from "../../../../../utils/s3-upload";
import { FCMTokenValidator } from "../../../../../utils/FcmValidation";

export class LoginUseCase {
  constructor(
    private readonly refreshTokenRepo: IRefreshTokenRepository,
    private readonly addressRepository: AddressRepository
  ) {}

  async execute(
    email: string,
    password: string,
    req?: Request,
    deviceToken?: string,
    deviceType?: "ios" | "android",
    timezone?: string // Add timezone parameter
  ) {
    const lowerEmail = email.toLowerCase();

    // Get user with default address included
    const user = await prisma.user.findUnique({
      where: { email: lowerEmail },
      include: {
        defaultAddress: true,
      },
    });
    if (!user || !user.password) throw new Error("Invalid credentials");

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) throw new Error("Invalid credentials");

    if (user.isBlocked) {
      throw new Error("Your account has been blocked. Please contact support.");
    }

    // Validate and update device token if provided
    if (deviceToken && deviceType) {
      console.log(`Validating FCM token for user ${user.id}...`);

      // Step 1: Basic format validation (fast check)
      if (!FCMTokenValidator.isValidTokenFormat(deviceToken)) {
        throw new Error(
          "Invalid FCM token format. Token must be a valid Firebase Cloud Messaging token."
        );
      }

      // Step 2: Firebase validation (thorough check)
      if (!FCMTokenValidator.isTestToken(deviceToken)) {
        console.log(`Performing Firebase validation for FCM token...`);
        const validation = await FCMTokenValidator.validateTokenWithFirebase(
          deviceToken
        );

        if (!validation.isValid) {
          console.error(`FCM token validation failed: ${validation.error}`);
          throw new Error(validation.error || "Invalid or expired FCM token");
        }

        console.log(`✅ FCM token validated successfully with Firebase`);
      } else {
        console.log(
          `✅ Test FCM token accepted (skipping Firebase validation)`
        );
      }

      console.log(`FCM token validation completed for user ${user.id}`);

      // Check if another user has this device token and clear it
      await prisma.user.updateMany({
        where: {
          deviceToken: deviceToken,
          NOT: { id: user.id },
        },
        data: {
          deviceToken: null,
          deviceType: null,
        },
      });

      // Update current user with validated device token and timezone
      await prisma.user.update({
        where: { id: user.id },
        data: {
          deviceToken: deviceToken,
          deviceType: deviceType,
          timezone: timezone || "America/Toronto", // Update timezone
        },
      });

      console.log(
        `Device token and timezone updated for user ${user.id} (${deviceType})`
      );
    } else if (timezone) {
      // Update timezone even if no device token is provided
      await prisma.user.update({
        where: { id: user.id },
        data: {
          timezone: timezone,
        },
      });

      console.log(`Timezone updated for user ${user.id} to ${timezone}`);
    }

    // Generate authentication tokens
    const tokenPayload = {
      id: user.id,
      email: user.email,
      isPasswordSet: user.isPasswordSet,
    };

    const accessToken = signAccessToken(tokenPayload);
    const refreshToken = signRefreshToken(tokenPayload);

    // Store refresh token in database
    await this.refreshTokenRepo.create({
      token: refreshToken,
      userId: user.id,
      expiresAt: getTokenExpiry(refreshToken),
      userAgent: req?.headers["user-agent"],
      ipAddress: req?.ip,
    });

    // Get updated user data with timezone
    const updatedUser = await prisma.user.findUnique({
      where: { id: user.id },
      include: {
        defaultAddress: true,
      },
    });

    // Get default address if exists
    let defaultAddressObject = null;
    if (updatedUser!.defaultAddressId) {
      const defaultAddress = await this.addressRepository.findById(
        updatedUser!.defaultAddressId
      );
      if (defaultAddress) {
        defaultAddressObject = {
          id: defaultAddress.id,
          userId: defaultAddress.userId,
          label: defaultAddress.label,
          address_lookup: defaultAddress.address_lookup,
          street: defaultAddress.street,
          unit: defaultAddress.unit,
          city: defaultAddress.city,
          postalCode: defaultAddress.postalCode,
          province: defaultAddress.province,
          latitude: defaultAddress.latitude,
          longitude: defaultAddress.longitude,
          isDefault: true,
        };
      }
    }

    // Create user data object with default address and timezone
    const userData = {
      id: updatedUser!.id,
      email: updatedUser!.email,
      firstName: updatedUser!.firstName,
      lastName: updatedUser!.lastName,
      profileImage: updatedUser!.profileImage,
      profileImageUrl: null as string | null,
      isVerified: updatedUser!.isVerified,
      isPasswordSet: updatedUser!.isPasswordSet,
      createdAt: updatedUser!.createdAt,
      deviceToken: deviceToken || updatedUser!.deviceToken,
      deviceType: deviceType || updatedUser!.deviceType,
      timezone: updatedUser!.timezone, // Include timezone in response
      defaultAddressId: updatedUser!.defaultAddressId || null,
      defaultAddress: defaultAddressObject, // Returns single default address object or null
    };
    const subscriptionInfo = {
      initialPlanChoice: updatedUser!.initialPlanChoice,
      initialPlanType: updatedUser!.initialPlanType,
      revenuecatUserId: updatedUser!.revenuecatUserId,
      isSubscribed: updatedUser!.isSubscribed,
      subscriptionType: updatedUser!.subscriptionType,
      productId: updatedUser!.productId,
      subscriptionExpiresAt: updatedUser!.subscriptionExpiresAt,
    };

    // Generate the presigned URL for the profile image if it exists
    if (updatedUser!.profileImage) {
      userData.profileImageUrl = await generatePresignedUrlFromKey(
        updatedUser!.profileImage
      );
    }

    return {
      message: "Login successful",
      accessToken,
      refreshToken,
      user: userData,
      subscriptionInfo: subscriptionInfo,
    };
  }
}
