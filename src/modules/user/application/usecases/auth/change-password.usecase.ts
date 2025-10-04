import { IUserRepository } from '../../../domain/repositories/user.repository';
import bcrypt from 'bcryptjs';
import { ChangePasswordInput } from '../../../interfaces/http/dtos/change-password.dto';

export class ChangePasswordUseCase {
  constructor(private readonly userRepo: IUserRepository) {}

  async execute(userId: string, data: ChangePasswordInput): Promise<void> {
    // Fetch the user
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Check if user has a password set
    if (!user.password) {
      throw new Error('User does not have a password set');
    }

    // Verify old password
    const isOldPasswordValid = await bcrypt.compare(data.oldPassword, user.password);
    if (!isOldPasswordValid) {
      throw new Error('Current password is incorrect');
    }

    // Check if new password is different from old password
    if (data.oldPassword === data.newPassword) {
      throw new Error('New password cannot be the same as your current password');
    }

    // Hash the new password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(data.newPassword, saltRounds);

    // Update the password
    await this.userRepo.updatePassword(userId, hashedPassword);
  }
}