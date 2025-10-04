// src/application/usecases/GetSubscriptionUseCase.ts
import { IStripeService } from '../../domain/services/IStripe.service';
import { prisma } from '../../../../config/Prisma/prisma';

export interface GetSubscriptionRequest {
  userId: string;
}

export interface SubscriptionResponse {
  id: string;
  status: string;
  plan: 'monthly' | 'yearly' | null;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  priceId: string;
  isActive: boolean;
}

export class GetSubscriptionUseCase {
  constructor(private stripeService: IStripeService) {}

  async execute(request: GetSubscriptionRequest): Promise<SubscriptionResponse> {
    const user = await prisma.user.findUnique({
      where: { id: request.userId },
      include: {
        subscriptions: {
          where: {
            status: { in: ['active', 'trialing', 'past_due'] }
          },
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      }
    });

    if (!user) {
      throw new Error('User not found');
    }

    const subscription = user.subscriptions[0];

    if (!subscription) {
      throw new Error('No active subscription found');
    }

    // Get plan type from price ID
    let plan: 'monthly' | 'yearly' | null = null;
    if (subscription.stripePriceId.includes('monthly')) {
      plan = 'monthly';
    } else if (subscription.stripePriceId.includes('yearly')) {
      plan = 'yearly';
    }

    return {
      id: subscription.id,
      status: subscription.status,
      plan,
      currentPeriodStart: subscription.currentPeriodStart,
      currentPeriodEnd: subscription.currentPeriodEnd,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
      priceId: subscription.stripePriceId,
      isActive: ['active', 'trialing'].includes(subscription.status)
    };
  }
}