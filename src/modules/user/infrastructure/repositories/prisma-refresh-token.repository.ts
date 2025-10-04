// src/modules/user/infrastructure/repositories/prisma-refresh-token.repository.ts
import { prisma } from '../../../../config/Prisma/prisma';
import { IRefreshTokenRepository } from '../../domain/repositories/refresh-token.repository';

export class PrismaRefreshTokenRepository implements IRefreshTokenRepository {
  async create(data: {
    token: string;
    userId: string;
    expiresAt: Date;
    userAgent?: string;
    ipAddress?: string;
  }): Promise<void> {
    await prisma.refreshToken.create({
      data
    });
  }
  
  async findByToken(token: string) {
    return prisma.refreshToken.findUnique({
      where: { token }
    });
  }
  
  async revokeByToken(token: string): Promise<void> {
    await prisma.refreshToken.update({
      where: { token },
      data: { isRevoked: true }
    });
  }
  
  async revokeAllForUser(userId: string): Promise<void> {
    await prisma.refreshToken.updateMany({
      where: { userId },
      data: { isRevoked: true }
    });
  }
  
  async deleteExpired(): Promise<void> {
    await prisma.refreshToken.deleteMany({
      where: {
        expiresAt: {
          lt: new Date()
        }
      }
    });
  }
}