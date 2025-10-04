import { prisma } from '../../../../config/Prisma/prisma';
import { IOtpRepository } from '../../domain/repositories/otp.repository';


export class PrismaOtpRepository implements IOtpRepository {
  async save(email: string, otp: string, expiresAt: Date) {
    await prisma.otpRequest.upsert({
      where: { email },
      update: { otp, expiresAt },
      create: { email, otp, expiresAt },
    });
  }

  async verify(email: string, otp: string) {
    const record = await prisma.otpRequest.findUnique({ where: { email } });
    if (!record || record.otp !== otp || record.expiresAt < new Date()) return false;
    return true;
  }

  async delete(email: string) {
    await prisma.otpRequest.delete({ where: { email } }).catch(() => {});
  }
}
