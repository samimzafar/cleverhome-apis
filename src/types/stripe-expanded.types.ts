// src/types/stripe.types.ts - Complete Stripe typing solution
import Stripe from 'stripe';

// ✅ Extended Subscription interface that handles different SDK versions
export interface ExtendedSubscription extends Stripe.Subscription {
  current_period_start: number;
  current_period_end: number;
  cancel_at_period_end: boolean;
  latest_invoice: string | ExtendedInvoice | null;
}

// ✅ Extended Invoice interface with payment_intent
export interface ExtendedInvoice extends Stripe.Invoice {
  payment_intent?: string | Stripe.PaymentIntent | null;
}

// ✅ Type for subscription with expanded invoice and payment intent
export interface SubscriptionWithPaymentIntent extends ExtendedSubscription {
  latest_invoice: ExtendedInvoice | null;
}

// ✅ Safe type guards
export function isExpandedInvoice(invoice: any): invoice is ExtendedInvoice {
  return invoice && typeof invoice === 'object' && typeof invoice.id === 'string';
}

export function hasExpandedPaymentIntent(invoice: ExtendedInvoice): boolean {
  return !!(invoice.payment_intent && typeof invoice.payment_intent === 'object');
}

export function isPaymentIntentObject(pi: any): pi is Stripe.PaymentIntent {
  return pi && typeof pi === 'object' && typeof pi.id === 'string' && 'status' in pi;
}

// ✅ Utility functions for safe property access
export function getSubscriptionPeriods(subscription: Stripe.Subscription | ExtendedSubscription): {
  currentPeriodStart: number;
  currentPeriodEnd: number;
} {
  const sub = subscription as any;
  
  return {
    currentPeriodStart: sub.current_period_start || sub.currentPeriodStart || 0,
    currentPeriodEnd: sub.current_period_end || sub.currentPeriodEnd || 0
  };
}

export function getCancelAtPeriodEnd(subscription: Stripe.Subscription | ExtendedSubscription): boolean {
  const sub = subscription as any;
  return sub.cancel_at_period_end ?? sub.cancelAtPeriodEnd ?? false;
}

// ✅ Safe payment intent extraction
export function extractPaymentIntent(subscription: Stripe.Subscription): {
  paymentIntent: Stripe.PaymentIntent | null;
  hasPaymentIntent: boolean;
  paymentIntentId: string | null;
  clientSecret: string | null;
  status: string | null;
} {
  const defaultResult = {
    paymentIntent: null,
    hasPaymentIntent: false,
    paymentIntentId: null,
    clientSecret: null,
    status: null
  };

  try {
    if (!subscription.latest_invoice) {
      return defaultResult;
    }

    const invoice = subscription.latest_invoice;
    
    // Handle string invoice ID
    if (typeof invoice === 'string') {
      return defaultResult;
    }

    // Handle expanded invoice
    const expandedInvoice = invoice as ExtendedInvoice;
    
    if (!expandedInvoice.payment_intent) {
      return defaultResult;
    }

    // Handle string payment intent ID
    if (typeof expandedInvoice.payment_intent === 'string') {
      return {
        ...defaultResult,
        paymentIntentId: expandedInvoice.payment_intent
      };
    }

    // Handle expanded payment intent
    const paymentIntent = expandedInvoice.payment_intent as Stripe.PaymentIntent;
    
    return {
      paymentIntent,
      hasPaymentIntent: true,
      paymentIntentId: paymentIntent.id,
      clientSecret: paymentIntent.client_secret || null,
      status: paymentIntent.status
    };

  } catch (error) {
    console.error('Error extracting payment intent:', error);
    return defaultResult;
  }
}

// ✅ Subscription creation response types
export interface SubscriptionCreationResult {
  subscription: ExtendedSubscription;
  paymentIntent: {
    id: string;
    status: string;
    clientSecret: string;
  } | null;
  requiresAction: boolean;
  requiresPaymentMethod: boolean;
  isSuccessful: boolean;
  message: string;
}

// ✅ API Response types
export interface CreateSubscriptionApiResponse {
  success: boolean;
  message: string;
  data: {
    subscription: {
      id: string;
      status: string;
      currentPeriodStart: Date;
      currentPeriodEnd: Date;
      cancelAtPeriodEnd: boolean;
    };
    paymentIntent?: {
      id: string;
      clientSecret: string;
      status: string;
    };
    requiresAction?: boolean;
    nextAction?: {
      type: string;
      instruction: string;
    };
  };
}

// ✅ Database subscription model (matches your Prisma schema)
export interface DbSubscription {
  id: string;
  userId: string;
  stripeSubscriptionId: string;
  stripePriceId: string;
  status: string;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ✅ Subscription status enum
export enum SubscriptionStatusEnum {
  ACTIVE = 'active',
  CANCELED = 'canceled',
  INCOMPLETE = 'incomplete',
  INCOMPLETE_EXPIRED = 'incomplete_expired',
  PAST_DUE = 'past_due',
  TRIALING = 'trialing',
  UNPAID = 'unpaid'
}

// ✅ Payment intent status enum
export enum PaymentIntentStatusEnum {
  REQUIRES_PAYMENT_METHOD = 'requires_payment_method',
  REQUIRES_CONFIRMATION = 'requires_confirmation',
  REQUIRES_ACTION = 'requires_action',
  PROCESSING = 'processing',
  REQUIRES_CAPTURE = 'requires_capture',
  CANCELED = 'canceled',
  SUCCEEDED = 'succeeded'
}