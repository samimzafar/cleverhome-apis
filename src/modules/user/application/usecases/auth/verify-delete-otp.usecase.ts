import { prisma } from "../../../../../config/Prisma/prisma";

export class VerifyDeleteOtpUseCase {
  async execute(email: string, otp: string) {
    const normalizedEmail = email.toLowerCase();

    const otpRecord = await prisma.otpRequest.findFirst({
      where: {
        email: normalizedEmail,
        otp,
        expiresAt: { gte: new Date() },
      },
    });

    if (!otpRecord) {
      throw new Error("Invalid OTP or OTP expired");
    }

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      throw new Error("User not found");
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        isDeleted: true,
        blockedAt: new Date(),
      },
    });
    await prisma.otpRequest.deleteMany({
      where: { email: normalizedEmail },
    });
    return { message: "Account deleted successfully" };
  }
}
