import { IStripeService } from "../../domain/services/IStripe.service";
import { ISubscriptionRepository } from "../../domain/repositories/subscription.repository";
import { IUserRepository } from "../../../user/domain/repositories/user.repository";
import { SubscriptionStatus } from "../../domain/entities/subscription.entity";
import Stripe from "stripe";

type StripePeriodEnd = {
  current_period_end: number;
};

// Define a type that guarantees current_period_end exists
export type StripeSubscriptionWithPeriod = Stripe.Subscription & StripePeriodEnd;

export class CancelSubscriptionUseCase {
  constructor(
    private stripeService: IStripeService,
    private subscriptionRepository: ISubscriptionRepository,
    private userRepository: IUserRepository
  ) {
    if (!stripeService || !subscriptionRepository || !userRepository) {
      throw new Error("Required dependencies not provided");
    }
  }

  async execute(
    userId: string
  ): Promise<{ success: boolean; message: string; accessUntil?: Date }> {
    // ✅ Step 1: Check if user exists
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new Error("User not found");
    }

    // ✅ Step 2: Find active subscription
    const subscription = await this.subscriptionRepository.findActiveByUserId(userId);
    if (!subscription) {
      throw new Error("No active subscription found");
    }

    // ✅ Step 3: Check if already cancelled
    if (
      subscription.status === SubscriptionStatus.CANCELED ||
      subscription.cancelAtPeriodEnd
    ) {
      throw new Error("Subscription is already cancelled");
    }

    // ✅ Step 4: Cancel subscription in Stripe
    const updatedSubscription = await this.stripeService.cancelSubscription(
      subscription.stripeSubscriptionId,
      true
    ) as Stripe.Subscription;

    // Get the period end from Stripe response
    const stripePeriodEnd = (updatedSubscription as any).current_period_end;
    if (!stripePeriodEnd || typeof stripePeriodEnd !== 'number') {
      throw new Error('Invalid Stripe period end value received');
    }

    // Convert Unix timestamp to milliseconds and create Date object
    const accessUntil = new Date(stripePeriodEnd * 1000);
    if (isNaN(accessUntil.getTime())) {
      throw new Error('Failed to create valid date from Stripe period end');
    }

    // Log the dates for debugging
    console.log('Stripe period end:', stripePeriodEnd);
    console.log('Access until date:', accessUntil.toISOString());

    // ✅ Step 5: Update in database
    await this.subscriptionRepository.updateByStripeSubscriptionId(
      subscription.stripeSubscriptionId,
      {
        cancelAtPeriodEnd: true,
        status: SubscriptionStatus.ACTIVE // Still active until period ends
      }
    );

    // ✅ Step 6: Remove customer ID if required
    await this.userRepository.updateStripeCustomerId(userId, null);

    // ✅ Step 7: Set user's plan to expire at period end
    await this.userRepository.updatePlan(userId, "free", accessUntil);

    return {
      success: true,
      message: "Subscription will be canceled at the end of your billing period",
      accessUntil
    };
  }
}