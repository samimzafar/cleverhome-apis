// src/modules/user/application/logout-all.usecase.ts
import { IRefreshTokenRepository } from '../../../domain/repositories/refresh-token.repository';

export class LogoutAllDevicesUseCase {
  constructor(private readonly refreshTokenRepo: IRefreshTokenRepository) {}

  async execute(userId: string) {
    try {
      await this.refreshTokenRepo.revokeAllForUser(userId);
      return { message: 'Logged out from all devices successfully' };
    } catch (error) {
      throw new Error('Failed to logout from all devices');
    }
  }
}