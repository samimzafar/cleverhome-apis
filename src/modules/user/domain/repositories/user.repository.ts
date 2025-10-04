import { User } from '../entities/user.entity';

export interface IUserRepository {
  create(user: User): Promise<User>;
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  updatePassword(userId: string, hashedPassword: string): Promise<void>;
  updateStripeCustomerId(userId: string, stripeCustomerId: string | null): Promise<void>; // UPDATED: Allow null
  updatePlan(userId: string, plan: 'free' | 'pro' | null, expiresAt?: Date, planType?: 'monthly' | 'yearly'): Promise<void>;
  updateDeviceToken(userId: string, deviceToken: string | null, deviceType?: 'ios' | 'android' | null): Promise<void>;
  getDeviceToken(userId: string): Promise<{ deviceToken: string | null; deviceType: 'ios' | 'android' | null } | null>;
  updateEmail(userId: string, email: string): Promise<void>;
  deleteUserAccount(userId: string): Promise<void>;

}