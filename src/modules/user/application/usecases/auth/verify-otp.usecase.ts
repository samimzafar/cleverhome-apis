import { IOtpRepository } from '../../../domain/repositories/otp.repository';
import { prisma } from '../../../../../config/Prisma/prisma';
import { signSetupToken } from '../../../../../config/Jwt/jwt';


export class VerifyOtpUseCase {
  constructor(private readonly otpRepo: IOtpRepository) {}

  async execute(email: string, otp: string) {
    const lowerEmail = email.toLowerCase();
    const valid = await this.otpRepo.verify(lowerEmail, otp);
    if (!valid) throw new Error('Invalid or expired OTP');

    const existing = await prisma.user.findUnique({ where: { email: lowerEmail } });

    let id: string;
    if (existing) {
      const updated = await prisma.user.update({
        where: { email: lowerEmail },
        data: { isVerified: true },
      });
      id = updated.id;
    } else {
      const created = await prisma.user.create({
        data: { email: lowerEmail, isVerified: true },
      });
      id = created.id;
    }

    await this.otpRepo.delete(lowerEmail);

    const token = signSetupToken({ id, email: lowerEmail });

    return { message: 'OTP verified successfully', token };
  }
}
