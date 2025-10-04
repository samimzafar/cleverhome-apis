import { IUserRepository } from '../../../domain/repositories/user.repository';

export class UpdateEmailUseCase {
  constructor(private userRepository: IUserRepository) {}

  async execute(userId: string, newEmail: string): Promise<void> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const existingUser = await this.userRepository.findByEmail(newEmail);
    if (existingUser && existingUser.id !== userId) {
      throw new Error('Email is already in use by another account');
    }

    await this.userRepository.updateEmail(userId, newEmail);
  }
}