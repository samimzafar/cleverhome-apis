// src/modules/user/application/set-password-update.usecase.ts
import { prisma } from '../../../../../config/Prisma/prisma';
import bcrypt from 'bcryptjs';
import { signAccessToken, signRefreshToken, getTokenExpiry } from '../../../../../config/Jwt/jwt';
import { IRefreshTokenRepository } from '../../../domain/repositories/refresh-token.repository';
import { Request } from 'express';

export class SetPasswordUpdatedUseCase {
  constructor(private readonly refreshTokenRepo: IRefreshTokenRepository) {}

  async execute(email: string, password: string, req?: Request) {
    const lowerEmail = email.toLowerCase();

    const user = await prisma.user.findUnique({ where: { email: lowerEmail } });
    if (!user || !user.password) throw new Error('Invalid credentials');

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) throw new Error('Invalid credentials');

    // Generate tokens
    const tokenPayload = { 
      id: user.id, 
      email: user.email, 
      isPasswordSet: user.isPasswordSet 
    };
    
    const accessToken = signAccessToken(tokenPayload);
    const refreshToken = signRefreshToken(tokenPayload);
    
    // Store refresh token
    await this.refreshTokenRepo.create({
      token: refreshToken,
      userId: user.id,
      expiresAt: getTokenExpiry(refreshToken),
      userAgent: req?.headers['user-agent'],
      ipAddress: req?.ip
    });

    const userData = {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      profileImage: user.profileImage,
      isVerified: user.isVerified,
      isPasswordSet: user.isPasswordSet,
      createdAt: user.createdAt
    };
    
    return { 
      message: 'Password set successfully', 
      accessToken,
      refreshToken,
      user: userData
    };
  }
}