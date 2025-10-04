import { prisma } from '../../../../../config/Prisma/prisma';
import { IOtpRepository } from '../../../domain/repositories/otp.repository';
import { MailService } from '../../../../../services/mail.service';
// import { MailService } from '../../../services/auth.service'; // Adjusted import to match the new service
import { randomInt } from 'crypto';


export class ForgotPasswordRequestOtpUseCase {
  constructor(private readonly otpRepo: IOtpRepository, private readonly mailer: MailService) {}

  async execute(email: string) {
    const lowerEmail = email.toLowerCase();

    const user = await prisma.user.findUnique({ where: { email: lowerEmail } });
    if (!user || !user.isPasswordSet) {
      throw new Error('No account exists with that email.');
    }

    const otp = randomInt(1000, 9999).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await this.otpRepo.save(lowerEmail, otp, expiresAt);
    await this.mailer.sendOtp(lowerEmail, otp, 'forgot-password');
    // await this.mailer.sendOtp(lowerEmail, otp); // Adjusted to match the new service method

    return { message: 'OTP sent to your email.' };
  }
}
