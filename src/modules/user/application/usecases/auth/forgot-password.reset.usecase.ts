import { prisma } from '../../../../../config/Prisma/prisma';
import bcrypt from 'bcryptjs';

export class ForgotPasswordResetUseCase {
  async execute(userId: string, newPassword: string) {
    if (!userId) throw new Error('User ID is required');
    
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('User not found');
    if (!user.isVerified) throw new Error('User not verified');

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update the user's password
    await prisma.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
        isPasswordSet: true,
      },
    });

    return { message: 'Password reset successfully' };
  }
}