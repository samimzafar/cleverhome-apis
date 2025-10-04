// src/application/usecases/UpdateSubscriptionPlanUseCase.ts - ROBUST VERSION
import { IStripeService } from '../../domain/services/IStripe.service';
import { ISubscriptionRepository } from '../../domain/repositories/subscription.repository';
import { SubscriptionStatus } from '../../domain/entities/subscription.entity';
import { extractSubscriptionPeriodsRobust } from '../../../../config/Stripe/debug'; // Adjust path
import Stripe from 'stripe';

export class UpdateSubscriptionPlanUseCase {
  constructor(
    private stripeService: IStripeService,
    private subscriptionRepository: ISubscriptionRepository
  ) {}

  async execute({
    userId,
    newPriceId
  }: {
    userId: string;
    newPriceId: string;
  }) {
    try {
      const currentSub = await this.subscriptionRepository.findActiveByUserId(userId);
      if (!currentSub) {
        throw new Error('No active subscription found');
      }

      console.log('🔄 UseCase: Starting ROBUST subscription update:', {
        userId,
        currentStripeId: currentSub.stripeSubscriptionId,
        currentPriceId: currentSub.stripePriceId,
        newPriceId
      });

      // ✅ Early check: if same price, return current subscription data
      if (currentSub.stripePriceId === newPriceId) {
        console.log('⚠️ UseCase: Same price detected, no update needed');
        return currentSub;
      }

      // ✅ ROBUST: Get period information BEFORE the update using multiple strategies
      console.log('🔍 UseCase: Getting robust period information before update...');
      const beforePeriods = await extractSubscriptionPeriodsRobust(currentSub.stripeSubscriptionId);
      console.log('📊 UseCase: Periods before update:', beforePeriods);

      // Update subscription in Stripe
      const updated = await this.stripeService.updateSubscriptionPlan({
        subscriptionId: currentSub.stripeSubscriptionId,
        newPriceId
      });

      // ✅ ROBUST: Get period information AFTER the update
      console.log('🔍 UseCase: Getting robust period information after update...');
      const afterPeriods = await extractSubscriptionPeriodsRobust(currentSub.stripeSubscriptionId);
      console.log('📊 UseCase: Periods after update:', afterPeriods);

      // ✅ Use the best available period information
      let finalPeriods = afterPeriods.success ? afterPeriods : beforePeriods;
      
      // ✅ If both failed, try to get from enhanced subscription response
      if (!finalPeriods.success && (updated as any)._periods) {
        finalPeriods = (updated as any)._periods;
        console.log('📊 UseCase: Using periods from enhanced subscription response');
      }

      console.log('📊 UseCase: Final periods decision:', {
        source: finalPeriods.source,
        success: finalPeriods.success,
        currentPeriodStart: finalPeriods.currentPeriodStart,
        currentPeriodEnd: finalPeriods.currentPeriodEnd
      });

      // ✅ Handle different period extraction outcomes
      if (finalPeriods.success && finalPeriods.currentPeriodStart > 0 && finalPeriods.currentPeriodEnd > 0) {
        // SUCCESS: We have valid period information
        const currentPeriodStartDate = new Date(finalPeriods.currentPeriodStart * 1000);
        const currentPeriodEndDate = new Date(finalPeriods.currentPeriodEnd * 1000);

        console.log('✅ UseCase: Using extracted period information:', {
          startDate: currentPeriodStartDate.toISOString(),
          endDate: currentPeriodEndDate.toISOString(),
          source: finalPeriods.source
        });

        const updatedSub = await this.subscriptionRepository.updateByStripeSubscriptionId(
          currentSub.stripeSubscriptionId,
          {
            stripePriceId: newPriceId,
            currentPeriodStart: currentPeriodStartDate,
            currentPeriodEnd: currentPeriodEndDate,
            cancelAtPeriodEnd: this.extractCancelAtPeriodEnd(updated),
            status: updated.status as SubscriptionStatus
          }
        );

        console.log('✅ UseCase: Subscription updated with robust periods');
        return updatedSub;

      } else {
        // FALLBACK: Use current database values but update price and status
        console.log('⚠️ UseCase: Period extraction failed, using database fallback with current date adjustments');
        
        // If database has invalid dates (1970), create reasonable defaults
        let startDate = currentSub.currentPeriodStart;
        let endDate = currentSub.currentPeriodEnd;
        
        const epoch = new Date('1970-01-01T00:00:00.000Z');
        if (startDate.getTime() === epoch.getTime() || endDate.getTime() === epoch.getTime()) {
          // Database has invalid dates, create current period
          const now = new Date();
          startDate = new Date(now.getFullYear(), now.getMonth(), 1); // Start of current month
          endDate = new Date(now.getFullYear(), now.getMonth() + 1, 1); // Start of next month
          
          console.log('🔧 UseCase: Created reasonable default periods:', {
            start: startDate.toISOString(),
            end: endDate.toISOString()
          });
        }

        const updatedSub = await this.subscriptionRepository.updateByStripeSubscriptionId(
          currentSub.stripeSubscriptionId,
          {
            stripePriceId: newPriceId,
            currentPeriodStart: startDate,
            currentPeriodEnd: endDate,
            cancelAtPeriodEnd: this.extractCancelAtPeriodEnd(updated),
            status: updated.status as SubscriptionStatus
          }
        );

        console.log('⚠️ UseCase: Subscription updated with fallback periods');
        return updatedSub;
      }

    } catch (error) {
      console.error('❌ UseCase: Error updating subscription plan:', error);
      throw error;
    }
  }

  private extractCancelAtPeriodEnd(subscription: Stripe.Subscription): boolean {
    // Safe extraction of cancel_at_period_end property
    return (subscription as any).cancel_at_period_end ?? false;
  }

  private convertStripeTimestamp(timestamp: number, fieldName?: string): Date {
    const fieldContext = fieldName ? ` for field '${fieldName}'` : '';
    
    if (!timestamp || typeof timestamp !== 'number') {
      throw new Error(`Invalid Stripe timestamp${fieldContext}: timestamp is ${timestamp} (type: ${typeof timestamp})`);
    }

    if (timestamp <= 0) {
      throw new Error(`Invalid Stripe timestamp${fieldContext}: timestamp must be positive, got ${timestamp}`);
    }

    const date = new Date(timestamp * 1000);
    
    if (isNaN(date.getTime())) {
      throw new Error(`Invalid Stripe timestamp${fieldContext}: failed to create valid date from timestamp ${timestamp}`);
    }

    return date;
  }
}