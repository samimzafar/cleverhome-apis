import { prisma } from "../../../../config/Prisma/prisma";
import { IUserRepository } from "../../domain/repositories/user.repository";
import { User } from "../../domain/entities/user.entity";

function mapPlanType(value: string | null): "monthly" | "yearly" | null {
  if (value === "monthly" || value === "yearly") return value;
  return null;
}

export class PrismaUserRepository implements IUserRepository {
  async create(user: User): Promise<User> {
    const created = await prisma.user.create({
      data: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        profileImage: user.profileImage,
        profileImageUrl: user.profileImageUrl, // ✅ Added
        timezone: user.timezone ?? "America/Toronto",
        password: user.password,
        isVerified: user.isVerified,
        isPasswordSet: user.isPasswordSet,
        initialPlanChoice: user.initialPlanChoice,
        initialPlanType: user.initialPlanType ?? null,
      },
    });

    return User.create({
      id: created.id,
      email: created.email,
      firstName: created.firstName ?? undefined,
      lastName: created.lastName ?? undefined,
      profileImage: created.profileImage ?? "",
      profileImageUrl: created.profileImageUrl ?? undefined, // ✅ Added
      createdAt: created.createdAt,
      password: created.password ?? undefined,
      isVerified: created.isVerified,
      isPasswordSet: created.isPasswordSet,
      timezone: created.timezone ?? "America/Toronto",
      stripeCustomerId: created.stripeCustomerId ?? undefined,
      currentPlan: created.currentPlan ?? undefined,
      planExpiresAt: created.planExpiresAt ?? undefined,
      initialPlanChoice: created.initialPlanChoice ?? undefined,
      initialPlanType: created.initialPlanType ?? null,
      planType: mapPlanType(created.planType),
    });
  }

  async findById(id: string): Promise<User | null> {
    const found = await prisma.user.findUnique({
      where: { id },
      include: {
        defaultAddress: true,
      },
    });

    if (!found) return null;
    console.log("Fetched currentPlan from DB:", found.currentPlan);

    return User.create({
      id: found.id,
      email: found.email,
      firstName: found.firstName ?? undefined,
      lastName: found.lastName ?? undefined,
      profileImage: found.profileImage ?? undefined,
      profileImageUrl: found.profileImageUrl ?? undefined, // ✅ Added
      createdAt: found.createdAt,
      password: found.password ?? undefined,
      isVerified: found.isVerified,
      isPasswordSet: found.isPasswordSet,
      defaultAddressId: found.defaultAddressId ?? undefined,
      timezone: found.timezone ?? undefined,
      stripeCustomerId: found.stripeCustomerId ?? undefined,
      currentPlan: found.currentPlan ?? undefined,
      planExpiresAt: found.planExpiresAt ?? undefined,
      initialPlanChoice: found.initialPlanChoice ?? undefined,
      initialPlanType: found.initialPlanType ?? null,
      planType: mapPlanType(found.planType),
      defaultAddress: found.defaultAddress
        ? {
            id: found.defaultAddress.id,
            userId: found.defaultAddress.userId,
            label: found.defaultAddress.label,
            address_lookup: found.defaultAddress.address_lookup ?? undefined,
            street: found.defaultAddress.street,
            unit: found.defaultAddress.unit ?? undefined,
            city: found.defaultAddress.city,
            postalCode: found.defaultAddress.postalCode,
            province: found.defaultAddress.province,
            latitude: found.defaultAddress.latitude ?? undefined,
            longitude: found.defaultAddress.longitude ?? undefined,
            isDefault: true,
          }
        : undefined,
    });
  }

  async findByEmail(email: string): Promise<User | null> {
    const found = await prisma.user.findUnique({ where: { email } });

    return found
      ? User.create({
          id: found.id,
          email: found.email,
          firstName: found.firstName ?? undefined,
          lastName: found.lastName ?? undefined,
          profileImage: found.profileImage ?? undefined,
          profileImageUrl: found.profileImageUrl ?? undefined, // ✅ Added
          createdAt: found.createdAt,
          password: found.password ?? undefined,
          isVerified: found.isVerified,
          isPasswordSet: found.isPasswordSet,
          timezone: found.timezone ?? undefined,
          stripeCustomerId: found.stripeCustomerId ?? undefined,
          currentPlan: found.currentPlan ?? undefined,
          planExpiresAt: found.planExpiresAt ?? undefined,
          initialPlanChoice: found.initialPlanChoice ?? undefined,
          planType: mapPlanType(found.planType),
        })
      : null;
  }

  async updatePassword(userId: string, hashedPassword: string): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new Error("User not found");
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
        isPasswordSet: true,
      },
    });
  }

  async updatePlan(
    userId: string,
    plan: "free" | "pro" | null,
    expiresAt?: Date,
    planType?: "monthly" | "yearly"
  ): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new Error("User not found");
    }

    // Validation logic
    if (plan === "pro" && !planType) {
      throw new Error("planType is required when setting plan to pro");
    }

    if (plan !== "pro" && planType) {
      throw new Error("planType should only be set for pro plans");
    }

    // Validate and sanitize the date
    let planExpiresAt: Date | null = null;
    if (expiresAt) {
      try {
        const date = new Date(expiresAt);
        if (isNaN(date.getTime())) {
          throw new Error('Invalid date provided');
        }
        planExpiresAt = date;
      } catch (error) {
        throw new Error('Failed to process expiration date');
      }
    }

    // Build update data
    const updateData: any = {
      currentPlan: plan,
      planExpiresAt: planExpiresAt,
      planType: plan === "pro" ? planType : null
    };

    // Update user record
    await prisma.user.update({
      where: { id: userId },
      data: updateData,
    });
  }

  async updateStripeCustomerId(
    userId: string,
    stripeCustomerId: string | null
  ): Promise<void> {
    await prisma.user.update({
      where: { id: userId },
      data: { stripeCustomerId }
    });
  }

  // ✅ NEW: Method to update profile image and URL
  async updateProfileImage(
    userId: string,
    profileImage: string,
    profileImageUrl: string
  ): Promise<void> {
    await prisma.user.update({
      where: { id: userId },
      data: {
        profileImage,
        profileImageUrl
      }
    });
  }

  // Device token methods
  async updateDeviceToken(
    userId: string,
    deviceToken: string | null,
    deviceType?: 'ios' | 'android' | null
  ): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new Error("User not found");
    }

    // If setting a new device token, clear it from other users
    if (deviceToken) {
      await prisma.user.updateMany({
        where: {
          deviceToken: deviceToken,
          NOT: { id: userId },
        },
        data: {
          deviceToken: null,
          deviceType: null,
        },
      });
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        deviceToken,
        deviceType,
      },
    });
  }

  async getDeviceToken(userId: string): Promise<{ deviceToken: string | null; deviceType: 'ios' | 'android' | null } | null> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        deviceToken: true,
        deviceType: true,
      },
    });

    if (!user) {
      return null;
    }

    return {
      deviceToken: user.deviceToken,
      deviceType: user.deviceType as 'ios' | 'android' | null,
    };
  }

  async updateEmail(userId: string, email: string): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new Error("User not found");
    }

    // Check if email is already taken by another user
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser && existingUser.id !== userId) {
      throw new Error("Email is already in use by another account");
    }

    // Update the email
    await prisma.user.update({
      where: { id: userId },
      data: { email }
    });
  }

  async deleteUserAccount(userId: string): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new Error("User not found");
    }

    // Use a transaction to ensure all deletions happen atomically
    await prisma.$transaction(async (tx) => {
      // Delete shopping list items
      await tx.shoppingListItem.deleteMany({
        where: { userId },
      });

      // Delete task overrides through recurring task series
      await tx.taskOverride.deleteMany({
        where: {
          recurringTaskSeries: {
            userId,
          },
        },
      });

      // Delete tasks
      await tx.task.deleteMany({
        where: { userId },
      });

      // Delete recurring task series
      await tx.recurringTaskSeries.deleteMany({
        where: { userId },
      });

      // Delete user selected systems
      await tx.userSelectedSystem.deleteMany({
        where: { userId },
      });

      // Delete addresses
      await tx.address.deleteMany({
        where: { userId },
      });

      // Delete refresh tokens
      await tx.refreshToken.deleteMany({
        where: { userId },
      });

      // Delete notifications
      await tx.notification.deleteMany({
        where: { userId },
      });

      // Delete subscriptions
      await tx.subscription.deleteMany({
        where: { userId },
      });

      // Delete OTP requests
      await tx.otpRequest.deleteMany({
        where: { email: user.email },
      });

      // Finally, delete the user
      await tx.user.delete({
        where: { id: userId },
      });
    });
  }

}