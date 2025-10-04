import { IOtpRepository } from '../../../domain/repositories/otp.repository';
import { prisma } from '../../../../../config/Prisma/prisma';
import { signAccessToken } from '../../../../../config/Jwt/jwt';


export class ForgotPasswordVerifyOtpUseCase {
  constructor(private readonly otpRepo: IOtpRepository) {}

  async execute(email: string, otp: string) {
    const lowerEmail = email.toLowerCase();

    const valid = await this.otpRepo.verify(lowerEmail, otp);
    if (!valid) throw new Error('Invalid or expired OTP');

    const user = await prisma.user.findUnique({ where: { email: lowerEmail } });
    if (!user || !user.isPasswordSet) throw new Error('Invalid request');

    const token = signAccessToken({ id: user.id, email: lowerEmail, isPasswordSet:user.isPasswordSet }, '10m');
    await this.otpRepo.delete(lowerEmail);

    return { message: 'OTP verified. You may now reset your password.', token };
  }
}
