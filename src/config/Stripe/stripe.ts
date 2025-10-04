import Stripe from 'stripe';
import dotenv from 'dotenv';
import { APP_CONSTANTS } from '../../constants/AppConstant/app.constants';
// import { STRIPE_CONFIG, getPlanFromPriceId, getPriceIdFromPlan, stripe } from '../../../../config/Stripe/stripe';
// import { PlanType, SubscriptionStatus } from '@prisma/client';
// Convert your string plans to PlanType enum
// export const mapStringToPlanType = (planString: string): PlanType => {
//   switch (planString) {
//     case 'monthly': return PlanType.MONTHLY;
//     case 'yearly': return PlanType.YEARLY;
//     case 'free': return PlanType.FREE;
//     default: return PlanType.FREE;
//   }
// };

// export const mapPlanTypeToString = (planType: PlanType): string => {
//   switch (planType) {
//     case PlanType.MONTHLY: return 'monthly';
//     case PlanType.YEARLY: return 'yearly';
//     case PlanType.FREE: return 'free';
//   }
// };

dotenv.config();

if (!APP_CONSTANTS.STRIPE_SECRET_KEY) {
  throw new Error('STRIPE_SECRET_KEY is required');
}
export const stripe = new Stripe(APP_CONSTANTS.STRIPE_SECRET_KEY, {
  apiVersion: '2025-05-28.basil',
  typescript: true,
});

export const STRIPE_CONFIG = {
  monthlyPriceId: APP_CONSTANTS.STRIPE_MONTHLY_PRICE_ID!,
  yearlyPriceId: APP_CONSTANTS.STRIPE_YEARLY_PRICE_ID!,
  webhookSecret: APP_CONSTANTS.STRIPE_WEBHOOK_SECRET!,
  monthlyPrice: APP_CONSTANTS.MONTHLY_PLAN_PRICE,
  yearlyPrice: APP_CONSTANTS.YEARLY_PLAN_PRICE,
  gracePeriodDays: APP_CONSTANTS.GRACE_PERIOD_DAYS,
};

// Helper functions
export const getPlanFromPriceId = (priceId: string): string => {
  if (priceId === STRIPE_CONFIG.monthlyPriceId) return 'monthly';
  if (priceId === STRIPE_CONFIG.yearlyPriceId) return 'yearly';
  return 'free';
};

export const getPriceIdFromPlan = (plan: string): string => {
  switch (plan) {
    case 'monthly': return STRIPE_CONFIG.monthlyPriceId;
    case 'yearly': return STRIPE_CONFIG.yearlyPriceId;
    default: throw new Error(`Invalid plan: ${plan}`);
  }
};

// Test mode indicator
export const isTestMode = APP_CONSTANTS.STRIPE_SECRET_KEY?.includes('test') ?? false;

console.log(`🔐 Stripe initialized in ${isTestMode ? 'TEST' : 'LIVE'} mode`);
