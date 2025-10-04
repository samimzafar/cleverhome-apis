// src/domain/services/IStripe.service.ts
import Stripe from "stripe";

export interface CreateSubscriptionRequest {
  userId: string;
  email: string;
  plan: "monthly" | "yearly";
  name?: string;
  paymentMethodId?: string;
  customerId?: string;
}

export interface IStripeService {
  findCustomerByEmail(email: string): Promise<Stripe.Customer | null>;
  createOrRetrieveCustomer(
    userId: string,
    email: string,
    name?: string
  ): Promise<string>;

  createSetupIntent(
    customerId: string,
    options?: any
  ): Promise<Stripe.SetupIntent>;
  createEphemeralKey(customerId: string): Promise<Stripe.EphemeralKey>; 
  
  attachPaymentMethod(
    paymentMethodId: string,
    customerId: string
  ): Promise<void>;

  updateCustomerDefaultPaymentMethod(
    customerId: string,
    paymentMethodId: string
  ): Promise<void>;

  // ✅ UPDATED: Return basic subscription type - we'll cast as needed
  createSubscription(options: {
    customerId: string;
    priceId: string;
    paymentMethodId: string;
    metadata?: Record<string, string>;
  }): Promise<Stripe.Subscription>;

  cancelSubscription(
    subscriptionId: string,
    cancelAtPeriodEnd: boolean
  ): Promise<Stripe.Subscription>;

  reactivateSubscription(subscriptionId: string): Promise<Stripe.Subscription>;

  listCustomerInvoices(
    customerId: string,
    limit: number
  ): Promise<Stripe.ApiList<Stripe.Invoice>>;

  retryInvoice(options: {
    customerId: string;
    paymentMethodId: string;
    invoiceId: string;
  }): Promise<Stripe.Invoice>;

  getSubscription(subscriptionId: string): Promise<Stripe.Subscription>;

  updateSubscriptionPlan(options: {
    subscriptionId: string;
    newPriceId: string;
    prorationBehavior?: Stripe.SubscriptionUpdateParams.ProrationBehavior;
  }): Promise<Stripe.Subscription>;

  listActivePrices(): Promise<any>;

  createCustomerPortalSession(
    customerId: string,
    returnUrl: string
  ): Promise<string>;
}