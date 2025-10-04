import { APP_CONSTANTS } from "../../../../constants/AppConstant/app.constants";

export enum SubscriptionStatus {
  ACTIVE = 'active',
  CANCELED = 'canceled',
  INCOMPLETE = 'incomplete',
  PAST_DUE = 'past_due',
  TRIALING = 'trialing',
  UNPAID = 'unpaid'
}

export class Subscription {
  constructor(
    public readonly id: string,
    public readonly userId: string,
    public readonly stripeSubscriptionId: string,
    public readonly stripePriceId: string,
    public readonly status: SubscriptionStatus,
    public readonly currentPeriodStart: Date,
    public readonly currentPeriodEnd: Date,
    public readonly cancelAtPeriodEnd: boolean,
    public readonly createdAt: Date,
    public readonly updatedAt: Date
  ) {}

  // ✅ IMPROVED: Better active status check
  public isActive(): boolean {
    return (this.status === SubscriptionStatus.ACTIVE || this.status === SubscriptionStatus.TRIALING) 
           && !this.isExpired();
  }

  public isExpired(): boolean {
    return this.currentPeriodEnd <= new Date();
  }

  public isPendingCancellation(): boolean {
    return this.cancelAtPeriodEnd && this.isActive();
  }

  public canReactivate(): boolean {
    return this.cancelAtPeriodEnd && this.isActive();
  }

  // ✅ IMPROVED: Better plan type detection with error handling
  public getPlanType(): 'monthly' | 'yearly' | 'unknown' {
    try {
      // ✅ FIXED: Use environment variables directly instead of requiring config
     const monthlyPriceId = APP_CONSTANTS.STRIPE_MONTHLY_PRICE_ID;
      const yearlyPriceId = APP_CONSTANTS.STRIPE_YEARLY_PRICE_ID;

      if (this.stripePriceId === monthlyPriceId) return 'monthly';
      if (this.stripePriceId === yearlyPriceId) return 'yearly';
      
      console.warn(`Unknown price ID: ${this.stripePriceId}`);
      return 'unknown';
    } catch (error) {
      console.error('Error determining plan type:', error);
      return 'unknown';
    }
  }

  public getDaysUntilExpiry(): number {
    const diffTime = this.currentPeriodEnd.getTime() - new Date().getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  // ✅ NEW: Check if subscription is in various states
  public isTrialing(): boolean {
    return this.status === SubscriptionStatus.TRIALING;
  }

  public isPastDue(): boolean {
    return this.status === SubscriptionStatus.PAST_DUE;
  }

  public isIncomplete(): boolean {
    return this.status === SubscriptionStatus.INCOMPLETE;
  }

  public isCanceled(): boolean {
    return this.status === SubscriptionStatus.CANCELED;
  }

  // ✅ NEW: Get human-readable status
  public getStatusDisplay(): string {
    switch (this.status) {
      case SubscriptionStatus.ACTIVE:
        return this.cancelAtPeriodEnd ? 'Active (Canceling)' : 'Active';
      case SubscriptionStatus.TRIALING:
        return 'Free Trial';
      case SubscriptionStatus.PAST_DUE:
        return 'Payment Past Due';
      case SubscriptionStatus.INCOMPLETE:
        return 'Payment Required';
      case SubscriptionStatus.CANCELED:
        return 'Canceled';
      case SubscriptionStatus.UNPAID:
        return 'Unpaid';
      default:
        return 'Unknown';
    }
  }

  // ✅ NEW: Check if payment is required
  public requiresPayment(): boolean {
    return this.status === SubscriptionStatus.INCOMPLETE || 
           this.status === SubscriptionStatus.PAST_DUE ||
           this.status === SubscriptionStatus.UNPAID;
  }

  // ✅ NEW: Get next billing date
  public getNextBillingDate(): Date | null {
    if (!this.isActive() || this.cancelAtPeriodEnd) {
      return null;
    }
    return this.currentPeriodEnd;
  }

  // ✅ NEW: Calculate subscription value
  public getCurrentPeriodValue(): number {
    const planType = this.getPlanType();
    
    const monthlyPrice = APP_CONSTANTS.MONTHLY_PLAN_PRICE; 
    const yearlyPrice = APP_CONSTANTS.YEARLY_PLAN_PRICE; 
    
    switch (planType) {
      case 'monthly':
        return monthlyPrice;
      case 'yearly':
        return yearlyPrice;
      default:
        return 0;
    }
  }

  // ✅ NEW: Get subscription summary for API responses
  public toSummary() {
    return {
      id: this.id,
      stripeSubscriptionId: this.stripeSubscriptionId,
      status: this.status,
      statusDisplay: this.getStatusDisplay(),
      planType: this.getPlanType(),
      currentPeriodStart: this.currentPeriodStart,
      currentPeriodEnd: this.currentPeriodEnd,
      nextBillingDate: this.getNextBillingDate(),
      cancelAtPeriodEnd: this.cancelAtPeriodEnd,
      isActive: this.isActive(),
      requiresPayment: this.requiresPayment(),
      daysUntilExpiry: this.getDaysUntilExpiry(),
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}