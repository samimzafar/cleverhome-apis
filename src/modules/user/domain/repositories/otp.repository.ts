// otp.repository.ts

export interface IOtpRepository {
    save(email: string, otp: string, expiresAt: Date): Promise<void>;
    verify(email: string, otp: string): Promise<boolean>;
    delete(email: string): Promise<void>;
  }
  