import { Request, Response } from "express";
import { GetProfileUseCase } from "../../../application/usecases/auth/get-profile.usecase";
import { PrismaUserRepository } from "../../../infrastructure/repositories/prisma-user.repository";
import { ProfileResponseDto } from "../dtos/get-profile.dto";
import { generatePresignedUrlFromKey } from "../../../../../utils/s3-upload";
import { prisma } from "../../../../../config/Prisma/prisma";
import { PrismaAddressRepository } from "../../../infrastructure/repositories/address.repository";

const userRepository = new PrismaUserRepository();
const addressRepository = new PrismaAddressRepository();
const getProfileUseCase = new GetProfileUseCase(userRepository);

export const getProfileHandler = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    // Assuming authentication middleware has set the user object on the request
    const id = req.user?.id;

    if (!id) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const user = await getProfileUseCase.execute(id);
    console.log("🚀 ~ user:1111", user);

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    // Get device information from database
    const userWithDeviceAndSubscriptionData = await prisma.user.findUnique({
      where: { id },
      select: {
        deviceToken: true,
        deviceType: true,
        initialPlanChoice: true,
        initialPlanType: true,
        revenuecatUserId: true,
        isSubscribed: true,
        subscriptionType: true,
        productId: true,
        subscriptionExpiresAt: true,
      },
    });

    // Get default address if exists
    let defaultAddressObject = null;
    if (user.defaultAddressId) {
      const defaultAddress = await addressRepository.findById(
        user.defaultAddressId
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

    // Create user data object matching login response structure
    const userData = {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      profileImage: user.profileImage,
      profileImageUrl: null as string | null,
      isVerified: user.isVerified,
      isPasswordSet: user.isPasswordSet,
      createdAt: user.createdAt || new Date(),
      deviceToken: userWithDeviceAndSubscriptionData?.deviceToken || null,
      deviceType: userWithDeviceAndSubscriptionData?.deviceType || null,
      timezone: user.timezone,
      defaultAddressId: user.defaultAddressId || null,
      defaultAddress: defaultAddressObject, // Returns single default address object or null
    };
    const subscriptionInfo = {
      initialPlanChoice: userWithDeviceAndSubscriptionData!.initialPlanChoice,
      initialPlanType: userWithDeviceAndSubscriptionData!.initialPlanType,
      revenuecatUserId: userWithDeviceAndSubscriptionData!.revenuecatUserId,
      isSubscribed: userWithDeviceAndSubscriptionData!.isSubscribed,
      subscriptionType: userWithDeviceAndSubscriptionData!.subscriptionType,
      productId: userWithDeviceAndSubscriptionData!.productId,
      subscriptionExpiresAt:
        userWithDeviceAndSubscriptionData!.subscriptionExpiresAt,
    };

    // Generate the presigned URL for the profile image if it exists
    if (user.profileImage) {
      userData.profileImageUrl = await generatePresignedUrlFromKey(
        user.profileImage
      );
    }

    res.status(200).json({
      message: "Profile fetched successfully",
      user: userData,
      subscriptionInfo,
    });
  } catch (err: any) {
    console.error("Profile fetch error:", err);
    res.status(500).json({ error: err.message });
  }
};
