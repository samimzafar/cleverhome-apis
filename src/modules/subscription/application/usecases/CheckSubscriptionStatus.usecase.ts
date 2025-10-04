// src/application/usecases/CheckSubscriptionStatusUseCase.ts
import { IStripeService } from '../../domain/services/IStripe.service';
import { prisma } from '../../../../config/Prisma/prisma';

export interface CheckSubscriptionStatusRequest {
  subscriptionId: string;
  userId: string;
}

export interface CheckSubscriptionStatusResponse {
  subscriptionId: string;
  status: string;
  stripeStatus: string;
  isActive: boolean;
  hasChanged: boolean;
  message: string;
}

export class CheckSubscriptionStatusUseCase {
  constructor(private stripeService: IStripeService) {}

  async execute(request: CheckSubscriptionStatusRequest): Promise<CheckSubscriptionStatusResponse> {
    // Get current DB status
    const dbSubscription = await prisma.subscription.findFirst({
      where: {
        stripeSubscriptionId: request.subscriptionId,
        userId: request.userId
      }
    });

    if (!dbSubscription) {
      throw new Error('Subscription not found');
    }

    // Get current Stripe status
    const stripeSubscription = await this.stripeService.getSubscription(request.subscriptionId);
    
    const hasChanged = dbSubscription.status !== stripeSubscription.status;
    const isActive = ['active', 'trialing'].includes(stripeSubscription.status);

    // Update DB if status changed
    if (hasChanged) {
      await prisma.subscription.update({
        where: { id: dbSubscription.id },
        data: { 
          status: stripeSubscription.status,
          // Update period info if available
          currentPeriodStart: new Date((stripeSubscription as any).current_period_start * 1000),
          currentPeriodEnd: new Date((stripeSubscription as any).current_period_end * 1000),
        }
      });

      // Update user plan if subscription became active
      if (isActive && !['active', 'trialing'].includes(dbSubscription.status)) {
        await prisma.user.update({
          where: { id: request.userId },
          data: {
            currentPlan: 'pro',
            planType: dbSubscription.stripePriceId.includes('year') ? 'yearly' : 'monthly'
          }
        });
      }
    }

    return {
      subscriptionId: request.subscriptionId,
      status: stripeSubscription.status,
      stripeStatus: stripeSubscription.status,
      isActive,
      hasChanged,
      message: hasChanged 
        ? `Subscription status updated from ${dbSubscription.status} to ${stripeSubscription.status}`
        : 'Subscription status unchanged'
    };
  }
}

// Add this method to SubscriptionController
