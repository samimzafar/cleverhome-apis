import { IUserRepository } from '../../../domain/repositories/user.repository';

export class GetDeviceTokenUseCase {
  constructor(private userRepository: IUserRepository) {}

  async execute(userId: string): Promise<{ deviceToken: string | null; deviceType: 'ios' | 'android' | null } | null> {
    const deviceInfo = await this.userRepository.getDeviceToken(userId);
    
    if (!deviceInfo) {
      throw new Error('User not found');
    }

    return deviceInfo;
  }
} 