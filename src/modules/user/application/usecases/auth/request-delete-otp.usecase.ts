import { randomInt } from "crypto";
import { MailService } from "../../../../../services/mail.service";
import { prisma } from "../../../../../config/Prisma/prisma";

export class RequestDeleteOtpUseCase {
  constructor(private readonly mailer: MailService) {}

  async execute(email: string) {
    const normalizedEmail = email.toLowerCase();

    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

     if (!user || user.isDeleted) {
      throw new Error("User not found or already deleted");
    }

    const otp = randomInt(1000, 10000).toString();
    const expiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

     await prisma.otpRequest.deleteMany({
      where: { email: normalizedEmail },
    });

    await prisma.otpRequest.create({
      data: {
        email: normalizedEmail,
        otp,
        expiresAt:expiry,
      },
    });

    await this.mailer.sendOtp(normalizedEmail, otp, 'delete-account');

    return { message: "OTP sent to your email to confirm account deletion" };
  }
}
