// src/domain/repositories/subscription.repository.ts - UPDATED INTERFACE
import { Subscription } from '../entities/subscription.entity';

export interface ISubscriptionRepository {
  // ✅ Existing methods
  findByUserId(userId: string): Promise<Subscription[]>;
  findActiveByUserId(userId: string): Promise<Subscription | null>;
  findByStripeSubscriptionId(stripeSubscriptionId: string): Promise<Subscription | null>;
  create(subscription: Subscription): Promise<Subscription>;
  updateByStripeSubscriptionId(
    stripeSubscriptionId: string,
    data: Partial<Subscription>
  ): Promise<Subscription | null>;

  // ✅ NEW: Additional methods for better handling
  upsert(subscription: Subscription): Promise<Subscription>;
  exists(stripeSubscriptionId: string): Promise<boolean>;
}