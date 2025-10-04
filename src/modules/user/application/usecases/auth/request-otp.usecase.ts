import { randomInt } from "crypto";
import { IOtpRepository } from "../../../domain/repositories/otp.repository";
import { MailService } from "../../../../../services/mail.service";
// import { MailService } from "../../../services/auth.service"; // Adjusted import to match the new service
import { prisma } from "../../../../../config/Prisma/prisma";

export class RequestOtpUseCase {
  constructor(
    private readonly otpRepo: IOtpRepository,
    private readonly mailer: MailService
  ) {}

  async execute(
    email: string,
    plan: "free" | "pro",
    initialPlanType?: string | null
  ) {
    const normalizedEmail = email.toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    
    if(existingUser?.isDeleted){
      throw new Error("User account has been deleted");
    }
    
    if (existingUser && existingUser.isPasswordSet) {
      throw new Error("User is already registered");
    }

    if (!existingUser) {
      await prisma.user.create({
        data: {
          email: normalizedEmail,
          isVerified: false,
          initialPlanChoice: plan,
          initialPlanType: initialPlanType ?? null, // ✅ store if provided
        },
      });
    } else {
      const updateData: any = {};

      if (!existingUser.initialPlanChoice) {
        updateData.initialPlanChoice = plan;
      }

      if (!existingUser.initialPlanType && initialPlanType) {
        updateData.initialPlanType = initialPlanType;
      }

      if (Object.keys(updateData).length > 0) {
        await prisma.user.update({
          where: { email: normalizedEmail },
          data: updateData,
        });
      }
    }

    const otp = randomInt(1000, 10000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await this.otpRepo.save(normalizedEmail, otp, expiresAt);
    await this.mailer.sendOtp(normalizedEmail, otp);

    return { message: "OTP sent to email" };
  }
}
