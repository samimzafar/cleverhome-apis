import { ISubscriptionRepository } from '../../domain/repositories/subscription.repository';
import { FeatureName, PLAN_FEATURES } from '../../../../config/Stripe/features';
import { UserPlan } from '../../domain/entities/user-plan.entity';
import { prisma } from '../../../../config/Prisma/prisma';

export interface FeatureAccessResult {
  hasAccess: boolean;
  currentPlan: string | null;
  planDisplayName: string;
  gracePeriod: boolean;
  requiresUpgrade: boolean;
  requiredPlan?: string;
  daysUntilExpiration?: number;
  subscriptionStatus?: string;
}

export class CheckFeatureAccessUseCase {
  constructor(
    private subscriptionRepository: ISubscriptionRepository
  ) {}

  async execute(userId: string, feature: FeatureName): Promise<FeatureAccessResult> {
    try {
      // ✅ IMPROVED: Get user data with all subscriptions
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          subscriptions: {
            orderBy: { createdAt: 'desc' }
          }
        }
      });

      if (!user) {
        throw new Error('User not found');
      }

      // Create UserPlan instance
      const userPlan = new UserPlan(
        user.id,
        user.currentPlan as 'free' | 'pro' | null,
        user.planExpiresAt,
        user.subscriptions
      );

      // Get current subscription status
      const activeSubscription = user.subscriptions.find(sub => 
        ['active', 'trialing'].includes(sub.status)
      );

      // Check feature access
      const hasAccess = userPlan.hasFeatureAccess(feature);
      const subscriptionStatus = userPlan.getSubscriptionStatus();
      
      // Determine if upgrade is required
      const upgradeInfo = userPlan.needsUpgradeForFeature(feature);

      return {
        hasAccess,
        currentPlan: userPlan.getEffectivePlan(),
        planDisplayName: userPlan.getPlanDisplayName(),
        gracePeriod: userPlan.isInGracePeriod(),
        requiresUpgrade: upgradeInfo.needsUpgrade,
        requiredPlan: upgradeInfo.requiredPlan || undefined,
        daysUntilExpiration: userPlan.getDaysUntilExpiration() ?? undefined,
        subscriptionStatus: activeSubscription?.status || 'none'
      };

    } catch (error) {
      console.error('Error checking feature access:', error);
      
      // ✅ SAFE FALLBACK: Deny access on error but provide meaningful info
      return {
        hasAccess: false,
        currentPlan: null,
        planDisplayName: 'Unknown',
        gracePeriod: false,
        requiresUpgrade: true,
        subscriptionStatus: 'error'
      };
    }
  }

  // ✅ NEW: Batch check multiple features for efficiency
  async checkMultipleFeatures(
    userId: string, 
    features: FeatureName[]
  ): Promise<Record<FeatureName, FeatureAccessResult>> {
    const results: Record<string, FeatureAccessResult> = {};
    
    // Get user data once
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        subscriptions: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!user) {
      // Return denied access for all features
      features.forEach(feature => {
        results[feature] = {
          hasAccess: false,
          currentPlan: null,
          planDisplayName: 'User Not Found',
          gracePeriod: false,
          requiresUpgrade: true
        };
      });
      return results;
    }

    const userPlan = new UserPlan(
      user.id,
      user.currentPlan as 'free' | 'pro' | null,
      user.planExpiresAt,
      user.subscriptions
    );

    // Check each feature
    features.forEach(feature => {
      const hasAccess = userPlan.hasFeatureAccess(feature);
      const upgradeInfo = userPlan.needsUpgradeForFeature(feature);
      
      results[feature] = {
        hasAccess,
        currentPlan: userPlan.getEffectivePlan(),
        planDisplayName: userPlan.getPlanDisplayName(),
        gracePeriod: userPlan.isInGracePeriod(),
        requiresUpgrade: upgradeInfo.needsUpgrade,
        requiredPlan: upgradeInfo.requiredPlan || undefined,
        daysUntilExpiration: userPlan.getDaysUntilExpiration() ?? undefined,
      };
    });

    return results;
  }

  // ✅ NEW: Get user's available features list
  async getUserAvailableFeatures(userId: string): Promise<{
    availableFeatures: FeatureName[];
    unavailableFeatures: FeatureName[];
    userPlan: any;
  }> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        subscriptions: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!user) {
      return {
        availableFeatures: [],
        unavailableFeatures: Object.values(PLAN_FEATURES).flat() as FeatureName[],
        userPlan: null
      };
    }

    const userPlan = new UserPlan(
      user.id,
      user.currentPlan as 'free' | 'pro' | null,
      user.planExpiresAt,
      user.subscriptions
    );

    return {
      availableFeatures: userPlan.getAvailableFeatures(),
      unavailableFeatures: userPlan.getUnavailableFeatures(),
      userPlan: {
        currentPlan: userPlan.getEffectivePlan(),
        planDisplayName: userPlan.getPlanDisplayName(),
        isPremium: userPlan.isPremiumUser(),
        isInGracePeriod: userPlan.isInGracePeriod(),
        subscriptionStatus: userPlan.getSubscriptionStatus()
      }
    };
  }
}