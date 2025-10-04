import { prisma } from '../../../../../config/Prisma/prisma';
import bcrypt from 'bcryptjs';


export class SetPasswordUseCase {
  async execute(id: string, password: string) {
    if (!id) throw new Error('id is required');
    const user = await prisma.user.findUnique({ where: { id: id } });
    if (!user) throw new Error('User not found');
    if (!user.isVerified) throw new Error('User not verified');

    const hashed = await bcrypt.hash(password, 10);

    await prisma.user.update({
      where: { id: id },
      data: {
        password: hashed,
        isPasswordSet: true,
      },
    });

    return { message: 'Password set successfully' };
  }
}