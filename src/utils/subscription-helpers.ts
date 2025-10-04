
// src/utils/subscription-helpers.ts - UPDATED VERSION
import Stripe from 'stripe';
import { 
  extractPaymentIntent, 
  getSubscriptionPeriods as getPeriodsTypeSafe,
  getCancelAtPeriodEnd
} from '../types/stripe-expanded.types';

// ✅ IMPROVED: Use the type-safe extraction function
export function safeGetPaymentIntent(
  subscription: Stripe.Subscription & {
    latest_invoice?: Stripe.Invoice | string | null;
  }
): Stripe.PaymentIntent | undefined {
  const result = extractPaymentIntent(subscription);
  return result.paymentIntent || undefined;
}

// ✅ NEW: Enhanced function to get complete payment intent info
export function getPaymentIntentInfo(subscription: Stripe.Subscription): {
  hasPaymentIntent: boolean;
  paymentIntentId?: string;
  paymentIntentStatus?: string;
  clientSecret?: string;
  requiresAction?: boolean;
  requiresPaymentMethod?: boolean;
} {
  const result = extractPaymentIntent(subscription);
  
  if (!result.hasPaymentIntent) {
    return { 
      hasPaymentIntent: false,
      requiresAction: false,
      requiresPaymentMethod: subscription.status === 'incomplete'
    };
  }
  
  const requiresAction = result.status ? [
    'requires_payment_method',
    'requires_confirmation',
    'requires_action'
  ].includes(result.status) : false;
  
  const requiresPaymentMethod = result.status === 'requires_payment_method';
  
  return {
    hasPaymentIntent: true,
    paymentIntentId: result.paymentIntentId || undefined,
    paymentIntentStatus: result.status || undefined,
    clientSecret: result.clientSecret || undefined,
    requiresAction,
    requiresPaymentMethod
  };
}

// ✅ IMPROVED: Use type-safe period extraction
export function getSubscriptionPeriods(subscription: any) {
  return getPeriodsTypeSafe(subscription);
}

// ✅ NEW: Utility to determine if subscription needs immediate payment
export function subscriptionNeedsPayment(subscription: Stripe.Subscription): boolean {
  if (subscription.status !== 'incomplete') {
    return false;
  }
  
  const invoice = subscription.latest_invoice;
  if (!invoice || typeof invoice === 'string') {
    return false;
  }
  
  const expandedInvoice = invoice as Stripe.Invoice;
  return expandedInvoice.amount_due > 0 && expandedInvoice.status === 'open';
}

// ✅ NEW: Get subscription summary for API responses
export function getSubscriptionSummary(subscription: Stripe.Subscription) {
  const paymentIntentInfo = getPaymentIntentInfo(subscription);
  const periods = getSubscriptionPeriods(subscription);
  const cancelAtPeriodEnd = getCancelAtPeriodEnd(subscription);
  
  return {
    id: subscription.id,
    status: subscription.status,
    currentPeriodStart: new Date(periods.currentPeriodStart * 1000),
    currentPeriodEnd: new Date(periods.currentPeriodEnd * 1000),
    cancelAtPeriodEnd,
    paymentIntent: paymentIntentInfo.hasPaymentIntent ? {
      id: paymentIntentInfo.paymentIntentId,
      status: paymentIntentInfo.paymentIntentStatus,
      clientSecret: paymentIntentInfo.clientSecret,
      requiresAction: paymentIntentInfo.requiresAction
    } : null,
    needsPayment: subscriptionNeedsPayment(subscription)
  };
}