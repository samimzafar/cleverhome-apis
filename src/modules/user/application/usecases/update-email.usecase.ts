import { IUserRepository } from '../../domain/repositories/user.repository';

export class UpdateEmailUseCase {
  constructor(private userRepository: IUserRepository) {}

  async execute(userId: string, email: string): Promise<void> {
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new Error('Invalid email format');
    }

    // Normalize email to lowercase
    const normalizedEmail = email.toLowerCase().trim();

    await this.userRepository.updateEmail(userId, normalizedEmail);
  }
}