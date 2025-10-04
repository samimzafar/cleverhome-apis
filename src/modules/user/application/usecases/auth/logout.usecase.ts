// src/modules/user/application/logout.usecase.ts
import { TokenBlacklistService } from '../../../../../services/token-blacklist.service';
import { IRefreshTokenRepository } from '../../../domain/repositories/refresh-token.repository';
import { getTokenExpiry } from '../../../../../config/Jwt/jwt';

export class LogoutUseCase {
  constructor(
    private readonly refreshTokenRepo: IRefreshTokenRepository,
    private readonly tokenBlacklistService: TokenBlacklistService
  ) {}

  async execute(accessToken: string, refreshToken?: string) {
    try {
      // Blacklist access token
      await this.tokenBlacklistService.blacklistToken(
        accessToken, 
        getTokenExpiry(accessToken)
      );
      
      // If refresh token provided, revoke it
      if (refreshToken) {
        try {
          const storedToken = await this.refreshTokenRepo.findByToken(refreshToken);
          if (storedToken) {
            await this.refreshTokenRepo.revokeByToken(refreshToken);
          }
        } catch (refreshError) {
          // If there's an error with the refresh token, we still want to blacklist the access token
          // Just log the error and continue
          console.error('Error revoking refresh token:', refreshError);
        }
      }
      
      return { message: 'Logout successful' };
    } catch (error) {
      throw new Error('Logout failed');
    }
  }
}