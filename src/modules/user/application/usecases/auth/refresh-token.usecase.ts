// src/modules/user/application/refresh-token.usecase.ts
import { signAccessToken, verifyRefreshToken, signRefreshToken, getTokenExpiry } from '../../../../../config/Jwt/jwt';
import { IRefreshTokenRepository } from '../../../domain/repositories/refresh-token.repository';
import { TokenBlacklistService } from '../../../../../services/token-blacklist.service';
import { Request } from 'express';

interface RefreshTokenPayload {
  id: string;
  email: string;
  isPasswordSet: boolean;
  tokenType: string;
  iat: number;
  exp: number;
}

export class RefreshTokenUseCase {
  constructor(
    private readonly refreshTokenRepo: IRefreshTokenRepository,
    private readonly tokenBlacklistService: TokenBlacklistService
  ) {}

  async execute(refreshToken: string, req?: Request) {
    try {
      // Find token in database
      const storedToken = await this.refreshTokenRepo.findByToken(refreshToken);
      
      if (!storedToken) {
        throw new Error('Invalid refresh token');
      }
      
      if (storedToken.isRevoked) {
        throw new Error('Refresh token has been revoked');
      }
      
      if (storedToken.expiresAt < new Date()) {
        throw new Error('Refresh token has expired');
      }

      // Verify refresh token cryptographically
      const decoded = verifyRefreshToken<RefreshTokenPayload>(refreshToken);
      
      if (decoded.tokenType !== 'refresh') {
        throw new Error('Invalid token type');
      }

      // Generate new tokens (token rotation)
      const tokenPayload = { 
        id: decoded.id, 
        email: decoded.email, 
        isPasswordSet: decoded.isPasswordSet 
      };
      
      const newAccessToken = signAccessToken(tokenPayload);
      const newRefreshToken = signRefreshToken(tokenPayload);
      
      // Revoke old refresh token
      await this.refreshTokenRepo.revokeByToken(refreshToken);
      
      // Store new refresh token
      await this.refreshTokenRepo.create({
        token: newRefreshToken,
        userId: decoded.id,
        expiresAt: getTokenExpiry(newRefreshToken),
        userAgent: req?.headers['user-agent'],
        ipAddress: req?.ip
      });
      
      return {
        message: 'Token refreshed successfully',
        accessToken: newAccessToken,
        refreshToken: newRefreshToken
      };
    } catch (error) {
      throw new Error('Invalid refresh token');
    }
  }
}