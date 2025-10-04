// src/utils/paymentIntentHelpers.ts
import Stripe from 'stripe';

export interface PaymentIntentInfo {
  id: string;
  status: string;
  client_secret: string | null;
  next_action?: Stripe.PaymentIntent.NextAction | null;
}

export interface PaymentResult {
  requiresAction: boolean;
  requiresNewPaymentMethod: boolean;
  isSuccessful: boolean;
  isProcessing: boolean;
  message: string;
}

export function analyzePaymentIntent(
  paymentIntent: Stripe.PaymentIntent,
  subscriptionStatus?: string
): PaymentResult {
  switch (paymentIntent.status) {
    case 'succeeded':
      // ✅ Special case: Payment succeeded but subscription might still be incomplete
      // This happens with default_incomplete behavior - webhook will activate it
      if (subscriptionStatus === 'incomplete') {
        return {
          requiresAction: false,
          requiresNewPaymentMethod: false,
          isSuccessful: true, // Payment was successful
          isProcessing: false,
          message: 'Payment completed successfully. Subscription will be activated shortly.'
        };
      }
      
      return {
        requiresAction: false,
        requiresNewPaymentMethod: false,
        isSuccessful: true,
        isProcessing: false,
        message: 'Payment completed successfully'
      };

    case 'requires_confirmation':
      return {
        requiresAction: true,
        requiresNewPaymentMethod: false,
        isSuccessful: false,
        isProcessing: false,
        message: 'Payment requires confirmation'
      };

    case 'requires_payment_method':
      return {
        requiresAction: false,
        requiresNewPaymentMethod: true,
        isSuccessful: false,
        isProcessing: false,
        message: 'Payment failed. Please try a different payment method.'
      };

    case 'processing':
      return {
        requiresAction: false,
        requiresNewPaymentMethod: false,
        isSuccessful: false,
        isProcessing: true,
        message: 'Payment is being processed'
      };

    case 'requires_capture':
      return {
        requiresAction: true,
        requiresNewPaymentMethod: false,
        isSuccessful: false,
        isProcessing: false,
        message: 'Payment requires capture'
      };

    case 'canceled':
      return {
        requiresAction: false,
        requiresNewPaymentMethod: true,
        isSuccessful: false,
        isProcessing: false,
        message: 'Payment was canceled'
      };

    default:
      return {
        requiresAction: false,
        requiresNewPaymentMethod: false,
        isSuccessful: false,
        isProcessing: false,
        message: 'Unknown payment status'
      };
  }
}

export function extractPaymentIntentInfo(paymentIntent: Stripe.PaymentIntent): PaymentIntentInfo {
  return {
    id: paymentIntent.id,
    status: paymentIntent.status,
    client_secret: paymentIntent.client_secret,
    next_action: paymentIntent.next_action || null,
  };
}