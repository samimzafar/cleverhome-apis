// src/modules/user/domain/repositories/refresh-token.repository.ts
export interface IRefreshTokenRepository {
  create(data: {
    token: string;
    userId: string;
    expiresAt: Date;
    userAgent?: string;
    ipAddress?: string;
  }): Promise<void>;
  
  findByToken(token: string): Promise<{
    id: string;
    token: string;
    userId: string;
    expiresAt: Date;
    isRevoked: boolean;
  } | null>;
  
  revokeByToken(token: string): Promise<void>;
  
  revokeAllForUser(userId: string): Promise<void>;
  
  deleteExpired(): Promise<void>;
}