import { Request, Response, NextFunction } from "express";
import { PrismaSubscriptionRepository } from "../modules/subscription/infrastructure/repositories/prisma-subscription.repository";
import { FeatureName, FEATURES } from "../config/Stripe/features";
import { CheckFeatureAccessUseCase } from "../modules/subscription/application/usecases/check-feature-access.usecase";

const subscriptionRepository = new PrismaSubscriptionRepository();
const checkFeatureAccess = new CheckFeatureAccessUseCase(
  subscriptionRepository
);

export const requireFeature = (feature: FeatureName) => {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const userId = req.user?.id; // Assuming you have auth middleware

      if (!userId) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const result = await checkFeatureAccess.execute(userId, feature);

      if (!result.hasAccess) {
        // ✅ FIXED: Better categorization of premium features
        const premiumFeatures: FeatureName[] = [
          FEATURES.AI_CHATBOT,
          FEATURES.NEARBY_STORE_FINDER,
        ];
        const isPremiumFeature = premiumFeatures.includes(feature);

        // ✅ IMPROVED: Better error messages based on user's current state
        let errorMessage = "Access denied to this feature.";
        let upgradeUrl: string | null = null;

        if (result.gracePeriod) {
          errorMessage = "Your subscription has expired. Please update your payment method to continue.";
          upgradeUrl = "/billing";
        } else if (isPremiumFeature) {
          errorMessage = `${getFeatureDisplayName(feature)} requires a Pro subscription.`;
          upgradeUrl = "/pricing";
        } else if (!result.currentPlan) {
          errorMessage = "Please select a plan to access this feature.";
          upgradeUrl = "/pricing";
        }

        res.status(403).json({
          error: "Feature access denied",
          feature,
          featureName: getFeatureDisplayName(feature),
          currentPlan: result.currentPlan,
          planDisplayName: result.planDisplayName,
          upgradeRequired: isPremiumFeature || !result.currentPlan,
          upgradeUrl,
          gracePeriod: result.gracePeriod,
          message: errorMessage,
        });
        return;
      }

      return next();
    } catch (error) {
      console.error("Feature access check failed:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  };
};

// Helper function to check multiple features (user needs ANY one)
export const requireAnyFeature = (features: FeatureName[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      // ✅ IMPROVED: Track which features were checked and their results
      const featureResults: { feature: FeatureName; hasAccess: boolean; result: any }[] = [];

      // Check if user has access to ANY of the features
      for (const feature of features) {
        const result = await checkFeatureAccess.execute(userId, feature);
        featureResults.push({ feature, hasAccess: result.hasAccess, result });
        
        if (result.hasAccess) {
          return next(); // User has access to at least one feature
        }
      }

      // No access to any feature - provide detailed error
      const premiumFeatures = features.filter((f) =>
        [FEATURES.AI_CHATBOT, FEATURES.NEARBY_STORE_FINDER].includes(f as typeof FEATURES.AI_CHATBOT | typeof FEATURES.NEARBY_STORE_FINDER)
      );

      // ✅ IMPROVED: Better error message based on what features were required
      const gracePeriod = featureResults.some(f => f.result.gracePeriod);
      let errorMessage = "Access denied to required features.";
      
      if (gracePeriod) {
        errorMessage = "Your subscription has expired. Please update your payment method to continue.";
      } else if (premiumFeatures.length > 0) {
        errorMessage = "This action requires a Pro subscription for premium features.";
      }

      return res.status(403).json({
        error: "Premium feature required",
        features: features.map((f) => getFeatureDisplayName(f)),
        upgradeRequired: premiumFeatures.length > 0,
        upgradeUrl: premiumFeatures.length > 0 ? "/pricing" : null,
        gracePeriod,
        message: errorMessage,
      });
    } catch (error) {
      console.error("Feature access check failed:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  };
};

// Helper function to require ALL features
export const requireAllFeatures = (features: FeatureName[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      // Check if user has access to ALL features
      for (const feature of features) {
        const result = await checkFeatureAccess.execute(userId, feature);

        if (!result.hasAccess) {
          const isPremiumFeature = ([
            FEATURES.AI_CHATBOT,
            FEATURES.NEARBY_STORE_FINDER,
          ] as FeatureName[]).includes(feature);

          // ✅ IMPROVED: Better error messages
          let errorMessage = `Access denied to ${getFeatureDisplayName(feature)}.`;
          let upgradeUrl: string | null = null;

          if (result.gracePeriod) {
            errorMessage = "Your subscription has expired. Please update your payment method to continue.";
            upgradeUrl = "/billing";
          } else if (isPremiumFeature) {
            errorMessage = `${getFeatureDisplayName(feature)} requires a Pro subscription.`;
            upgradeUrl = "/pricing";
          }

          return res.status(403).json({
            error: "Required feature access denied",
            missingFeature: getFeatureDisplayName(feature),
            allRequiredFeatures: features.map((f) => getFeatureDisplayName(f)),
            upgradeRequired: isPremiumFeature,
            upgradeUrl,
            gracePeriod: result.gracePeriod,
            message: errorMessage,
          });
        }
      }

      return next(); // User has access to all features
    } catch (error) {
      console.error("Feature access check failed:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  };
};

// ✅ ENHANCED: More comprehensive feature display names
function getFeatureDisplayName(feature: FeatureName): string {
  const displayNames = {
    [FEATURES.AUTH]: "Authentication",
    [FEATURES.ADD_UPDATE_ADDRESS]: "Address Management",
    [FEATURES.SELECT_SYSTEMS]: "System Selection",
    [FEATURES.CREATE_TASKS]: "Task Creation",
    [FEATURES.ITEM_LIST]: "Item Lists",
    [FEATURES.NOTIFICATIONS]: "Notifications",
    [FEATURES.AI_CHATBOT]: "AI Chatbot",
    [FEATURES.NEARBY_STORE_FINDER]: "Nearby Store Finder",
  };

  return displayNames[feature] || feature;
}