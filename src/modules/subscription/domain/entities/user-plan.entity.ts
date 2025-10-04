import { PLAN_DISPLAY_NAMES, PLAN_FEATURES, FeatureName, } from "../../../../config/Stripe/features";

export class UserPlan {
  constructor(
    public readonly userId: string,
    public readonly currentPlan: 'free' | 'pro' | null,
    public readonly planExpiresAt: Date | null,
    public readonly subscriptions: any[]
  ) {}

  public getEffectivePlan(): 'free' | 'pro' | null {
    // If in grace period, keep current plan access
    if (this.isInGracePeriod() && this.currentPlan === 'pro') {
      return 'pro';
    }

    // Check for active subscription
    const activeSubscription = this.subscriptions.find(sub => 
      ['active', 'trialing'].includes(sub.status) && 
      new Date(sub.currentPeriodEnd) > new Date()
    );

    if (activeSubscription) {
      return 'pro';
    }

    // Return current plan or null if never selected
    return this.currentPlan;
  }

  public isPremiumUser(): boolean {
    return this.getEffectivePlan() === 'pro';
  }

  public hasSelectedPlan(): boolean {
    return this.currentPlan !== null;
  }

  public isFreeTier(): boolean {
    const effectivePlan = this.getEffectivePlan();
    return effectivePlan === 'free' || effectivePlan === null;
  }

  public getPlanType(): 'monthly' | 'yearly' | null {
    if (!this.isPremiumUser()) return null;
    
    const activeSubscription = this.subscriptions.find(sub => 
      ['active', 'trialing'].includes(sub.status)
    );
    
    return activeSubscription?.planType || null;
  }

  public getPlanDisplayName(): string {
    const plan = this.getEffectivePlan();
    if (plan === null) return 'No Plan Selected';
    return PLAN_DISPLAY_NAMES[plan] || 'Unknown Plan';
  }

  // ✅ FIXED: Updated to handle null plan correctly
  public hasFeatureAccess(feature: FeatureName): boolean {
    const effectivePlan = this.getEffectivePlan();
    
    // If no plan selected, only allow free features
    if (effectivePlan === null) {
      return PLAN_FEATURES.free?.includes(feature) || false;
    }
    
    return PLAN_FEATURES[effectivePlan]?.includes(feature) || false;
  }

  public isInGracePeriod(): boolean {
    if (!this.planExpiresAt) return false;
    const gracePeriodDays = 7;
    const now = new Date();
    return now <= new Date(this.planExpiresAt.getTime() + gracePeriodDays * 24 * 60 * 60 * 1000);
  }

  // ✅ FIXED: Updated to handle null plan correctly
  public getAvailableFeatures(): FeatureName[] {
    const effectivePlan = this.getEffectivePlan();
    
    if (effectivePlan === null) {
      return PLAN_FEATURES.free || []; // No plan = only free features
    }
    
    return PLAN_FEATURES[effectivePlan] || [];
  }

  // ✅ FIXED: Updated to handle null plan correctly
  public getUnavailableFeatures(): FeatureName[] {
    const availableFeatures = this.getAvailableFeatures();
    const allFeatures = Object.values(PLAN_FEATURES).flat() as FeatureName[];
    
    return allFeatures.filter(feature => !availableFeatures.includes(feature));
  }

  // ✅ NEW: Check if plan is about to expire (within 3 days)
  public isNearExpiration(): boolean {
    if (!this.planExpiresAt) return false;
    
    const now = new Date();
    const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    
    return this.planExpiresAt <= threeDaysFromNow && this.planExpiresAt > now;
  }

  // ✅ NEW: Get days until expiration
  public getDaysUntilExpiration(): number | null {
    if (!this.planExpiresAt) return null;
    
    const now = new Date();
    const diffTime = this.planExpiresAt.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return diffDays;
  }

  // ✅ NEW: Check if user needs to upgrade for a specific feature
  public needsUpgradeForFeature(feature: FeatureName): { needsUpgrade: boolean; requiredPlan: string | null } {
    if (this.hasFeatureAccess(feature)) {
      return { needsUpgrade: false, requiredPlan: null };
    }

    // Find the minimum plan that includes this feature
    for (const [planType, features] of Object.entries(PLAN_FEATURES)) {
      if (features.includes(feature)) {
        return { needsUpgrade: true, requiredPlan: planType };
      }
    }

    return { needsUpgrade: true, requiredPlan: null }; // Feature not available in any plan
  }

  // ✅ FIXED: Updated status logic
  public getSubscriptionStatus(): {
    status: 'active' | 'expired' | 'grace_period' | 'no_plan';
    message: string;
    actionRequired: boolean;
  } {
    if (this.getEffectivePlan() === null) {
      return {
        status: 'no_plan',
        message: 'No plan selected',
        actionRequired: true
      };
    }

    if (this.isInGracePeriod()) {
      return {
        status: 'grace_period',
        message: 'Subscription expired - grace period active',
        actionRequired: true
      };
    }

    if (this.isPremiumUser()) {
      const daysUntilExpiration = this.getDaysUntilExpiration();
      if (daysUntilExpiration !== null && daysUntilExpiration <= 3) {
        return {
          status: 'active',
          message: `Subscription expires in ${daysUntilExpiration} days`,
          actionRequired: true
        };
      }
      
      return {
        status: 'active',
        message: 'Subscription active',
        actionRequired: false
      };
    }

    return {
      status: 'active',
      message: 'Free plan active',
      actionRequired: false
    };
  }
}