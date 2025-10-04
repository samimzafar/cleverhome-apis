// src/infrastructure/services/Stripe.service.ts
import { IStripeService } from "../../domain/services/IStripe.service";
import { stripe } from "../../../../config/Stripe/stripe";
import { prisma } from "../../../../config/Prisma/prisma";
import Stripe from "stripe";
import { 
  ExtendedSubscription,
  getSubscriptionPeriods,
  getCancelAtPeriodEnd,
  extractPaymentIntent,
  isPaymentIntentObject
} from "../../../../types/stripe-expanded.types";

export class StripeService implements IStripeService {
  
  async findCustomerByEmail(email: string): Promise<Stripe.Customer | null> {
    try {
      const customers = await stripe.customers.list({ email, limit: 1 });
      return customers.data.length > 0 ? customers.data[0] : null;
    } catch (error) {
      console.error('❌ Error finding customer by email:', error);
      return null;
    }
  }

  async createOrRetrieveCustomer(
    userId: string,
    email: string,
    name?: string
  ): Promise<string> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
      });

      if (user?.stripeCustomerId) {
        console.log('✅ Customer already exists:', user.stripeCustomerId);
        return user.stripeCustomerId;
      }

      console.log('🔄 Creating new Stripe customer for user:', userId);
      const customer = await stripe.customers.create({
        email,
        name,
        metadata: { userId },
      });

      await prisma.user.update({
        where: { id: userId },
        data: { stripeCustomerId: customer.id },
      });

      console.log('✅ New customer created:', customer.id);
      return customer.id;
    } catch (error) {
      console.error('❌ Error creating/retrieving customer:', error);
      throw error;
    }
  }

  async createSetupIntent(
    customerId: string,
    options: any = {}
  ): Promise<Stripe.SetupIntent> {
    try {
      return await stripe.setupIntents.create({
        customer: customerId,
        usage: "off_session",
        ...options,
      });
    } catch (error) {
      console.error('❌ Error creating setup intent:', error);
      throw error;
    }
  }

  async createEphemeralKey(customerId: string): Promise<Stripe.EphemeralKey> {
    try {
      return await stripe.ephemeralKeys.create(
        { customer: customerId },
        { apiVersion: "2023-10-16" }
      );
    } catch (error) {
      console.error('❌ Error creating ephemeral key:', error);
      throw error;
    }
  }

  async attachPaymentMethod(
    paymentMethodId: string,
    customerId: string
  ): Promise<void> {
    try {
      await stripe.paymentMethods.attach(paymentMethodId, {
        customer: customerId,
      });
    } catch (error) {
      console.error('❌ Error attaching payment method:', error);
      throw error;
    }
  }

  async updateCustomerDefaultPaymentMethod(
    customerId: string,
    paymentMethodId: string
  ): Promise<void> {
    try {
      await stripe.customers.update(customerId, {
        invoice_settings: {
          default_payment_method: paymentMethodId,
        },
      });
    } catch (error) {
      console.error('❌ Error updating default payment method:', error);
      throw error;
    }
  }

  async createSubscription(options: {
    customerId: string;
    priceId: string;
    paymentMethodId: string;
    metadata?: Record<string, string>;
  }): Promise<Stripe.Subscription> {
    try {
      console.log('🚀 Starting subscription creation:', {
        customerId: options.customerId,
        priceId: options.priceId,
        paymentMethodId: options.paymentMethodId?.substring(0, 10) + '...'
      });

      // 1. Attach payment method to customer
      await this.attachPaymentMethod(options.paymentMethodId, options.customerId);
      await this.updateCustomerDefaultPaymentMethod(options.customerId, options.paymentMethodId);

      console.log('✅ Payment method attached and set as default');

      // 2. Create subscription
      const subscription = await stripe.subscriptions.create({
        customer: options.customerId,
        items: [{ price: options.priceId }],
        default_payment_method: options.paymentMethodId,
        expand: ["latest_invoice.payment_intent", "pending_setup_intent"],
        metadata: options.metadata,
        payment_behavior: "default_incomplete",
        payment_settings: {
          save_default_payment_method: "on_subscription",
          payment_method_types: ["card"],
        },
      });

      const { currentPeriodStart, currentPeriodEnd } = getSubscriptionPeriods(subscription);
      console.log('📊 Subscription created:', {
        id: subscription.id,
        status: subscription.status,
        currentPeriodStart,
        currentPeriodEnd,
        hasLatestInvoice: !!subscription.latest_invoice
      });

      // 3. Handle incomplete subscriptions
      if (subscription.status === 'incomplete') {
        return await this.handleIncompleteSubscription(subscription);
      }

      console.log('✅ Subscription created successfully with status:', subscription.status);
      return subscription;

    } catch (error) {
      console.error("❌ Subscription creation error:", error);
      throw error;
    }
  }

  private async handleIncompleteSubscription(subscription: Stripe.Subscription): Promise<Stripe.Subscription> {
    try {
      console.log('🔧 Handling incomplete subscription:', subscription.id);

      // Extract payment intent using utility function
      const paymentIntentInfo = extractPaymentIntent(subscription);
      
      if (paymentIntentInfo.hasPaymentIntent) {
        console.log('✅ Payment intent found:', {
          id: paymentIntentInfo.paymentIntentId,
          status: paymentIntentInfo.status,
          hasClientSecret: !!paymentIntentInfo.clientSecret
        });
        return subscription;
      }

      // If no payment intent, try to create one by processing the invoice
      const invoice = subscription.latest_invoice;
      if (!invoice || typeof invoice === 'string') {
        throw new Error('No processable invoice found for incomplete subscription');
      }

      const expandedInvoice = invoice as Stripe.Invoice;

      if (expandedInvoice.amount_due > 0 && expandedInvoice.status === 'open') {
        return await this.processInvoicePayment(subscription, expandedInvoice);
      }

      return subscription;
    } catch (error) {
      console.error('❌ Error handling incomplete subscription:', error);
      throw error;
    }
  }

  private async processInvoicePayment(
    subscription: Stripe.Subscription, 
    invoice: Stripe.Invoice
  ): Promise<Stripe.Subscription> {
    try {
      console.log('💳 Processing invoice payment:', {
        invoiceId: invoice.id,
        amountDue: invoice.amount_due,
        customerId: subscription.customer
      });

      if (!invoice.id) {
        throw new Error('Invoice ID is undefined');
      }

      try {
        await stripe.invoices.pay(invoice.id, {
          expand: ['payment_intent'],
          payment_method: subscription.default_payment_method as string,
        });

        // Get updated subscription
        const updatedSubscription = await stripe.subscriptions.retrieve(subscription.id, {
          expand: ["latest_invoice.payment_intent"]
        });

        console.log('✅ Invoice payment processed successfully');
        return updatedSubscription;

      } catch (payError: any) {
        console.log('⚠️ Invoice payment requires action:', {
          error: payError.message,
          code: payError.code
        });

        if (payError.code === 'invoice_payment_intent_requires_action') {
          const updatedSubscription = await stripe.subscriptions.retrieve(subscription.id, {
            expand: ["latest_invoice.payment_intent"]
          });
          return updatedSubscription;
        }

        // Fallback: create manual payment intent
        return await this.createManualPaymentIntent(subscription, invoice);
      }
    } catch (error) {
      console.error('❌ Error processing invoice payment:', error);
      throw error;
    }
  }

  private async createManualPaymentIntent(
    subscription: Stripe.Subscription, 
    invoice: Stripe.Invoice
  ): Promise<Stripe.Subscription> {
    try {
      console.log('🔧 Creating manual payment intent as fallback');

      const paymentIntent = await stripe.paymentIntents.create({
        amount: invoice.amount_due,
        currency: invoice.currency,
        customer: subscription.customer as string,
        payment_method: subscription.default_payment_method as string,
        confirmation_method: 'manual',
        confirm: false,
        setup_future_usage: 'off_session',
        metadata: {
          subscription_id: subscription.id,
          invoice_id: invoice.id || '',
          type: 'subscription_payment'
        }
      });

      console.log('✅ Manual payment intent created:', {
        id: paymentIntent.id,
        status: paymentIntent.status,
        hasClientSecret: !!paymentIntent.client_secret
      });

      // Return subscription with payment intent attached
      const modifiedSubscription = { ...subscription } as any;
      modifiedSubscription.latest_invoice = {
        ...invoice,
        payment_intent: paymentIntent
      };

      return modifiedSubscription;
    } catch (error) {
      console.error('❌ Error creating manual payment intent:', error);
      throw error;
    }
  }

  async cancelSubscription(
    subscriptionId: string,
    cancelAtPeriodEnd: boolean
  ): Promise<Stripe.Subscription> {
    try {
      console.log('🔄 Canceling subscription:', { subscriptionId, cancelAtPeriodEnd });
      
      const subscription = await stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: cancelAtPeriodEnd,
      });

      const cancelStatus = getCancelAtPeriodEnd(subscription);
      console.log('✅ Subscription cancel status updated:', { 
        id: subscription.id, 
        cancelAtPeriodEnd: cancelStatus 
      });

      return subscription;
    } catch (error) {
      console.error('❌ Error canceling subscription:', error);
      throw error;
    }
  }

  async reactivateSubscription(subscriptionId: string): Promise<Stripe.Subscription> {
    try {
      console.log('🔄 Reactivating subscription:', subscriptionId);
      
      const subscription = await stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: false,
      });

      console.log('✅ Subscription reactivated:', subscription.id);
      return subscription;
    } catch (error) {
      console.error('❌ Error reactivating subscription:', error);
      throw error;
    }
  }

  async listCustomerInvoices(
    customerId: string,
    limit: number
  ): Promise<Stripe.ApiList<Stripe.Invoice>> {
    try {
      return await stripe.invoices.list({
        customer: customerId,
        limit,
      });
    } catch (error) {
      console.error('❌ Error listing customer invoices:', error);
      throw error;
    }
  }

  async retryInvoice(options: {
    customerId: string;
    paymentMethodId: string;
    invoiceId: string;
  }): Promise<Stripe.Invoice> {
    try {
      console.log('🔄 Retrying invoice payment:', options.invoiceId);

      await this.attachPaymentMethod(options.paymentMethodId, options.customerId);
      await this.updateCustomerDefaultPaymentMethod(options.customerId, options.paymentMethodId);

      const invoice = await stripe.invoices.retrieve(options.invoiceId);
      console.log('✅ Invoice retry setup completed');
      
      return invoice;
    } catch (error) {
      console.error('❌ Error retrying invoice:', error);
      throw error;
    }
  }

  async getSubscription(subscriptionId: string): Promise<Stripe.Subscription> {
    try {
      return await stripe.subscriptions.retrieve(subscriptionId, {
        expand: ["latest_invoice.payment_intent"],
      });
    } catch (error) {
      console.error('❌ Error getting subscription:', error);
      throw error;
    }
  }

  // ✅ FIXED: Completely rewritten updateSubscriptionPlan with proper type handling
  async updateSubscriptionPlan(options: {
    subscriptionId: string;
    newPriceId: string;
    prorationBehavior?: Stripe.SubscriptionUpdateParams.ProrationBehavior;
  }): Promise<Stripe.Subscription> {
    try {
      console.log('🔄 Starting subscription plan update:', {
        subscriptionId: options.subscriptionId,
        newPriceId: options.newPriceId,
        prorationBehavior: options.prorationBehavior || 'create_prorations'
      });

      // Get current subscription with ALL properties
      const currentSubscription = await stripe.subscriptions.retrieve(
        options.subscriptionId
      );

      if (!currentSubscription.items.data[0]) {
        throw new Error('No subscription items found');
      }

      const currentPriceId = currentSubscription.items.data[0].price.id;
      const { currentPeriodStart: currentStart, currentPeriodEnd: currentEnd } = getSubscriptionPeriods(currentSubscription);
      
      console.log('📊 Current subscription details:', {
        currentPriceId,
        newPriceId: options.newPriceId,
        status: currentSubscription.status,
        hasCurrentPeriodStart: 'current_period_start' in currentSubscription,
        hasCurrentPeriodEnd: 'current_period_end' in currentSubscription,
        currentPeriodStart: currentStart,
        currentPeriodEnd: currentEnd
      });

      // ✅ Early return if same price - no update needed
      if (currentPriceId === options.newPriceId) {
        console.log('⚠️ Same price detected, returning current subscription without update');
        return currentSubscription;
      }

      // Update the subscription
      const updatedSubscription = await stripe.subscriptions.update(options.subscriptionId, {
        items: [{
          id: currentSubscription.items.data[0].id,
          price: options.newPriceId,
        }],
        proration_behavior: options.prorationBehavior || "create_prorations"
      });

      // ✅ CRITICAL: Retrieve the subscription again to get complete data
      const finalSubscription = await stripe.subscriptions.retrieve(
        options.subscriptionId
      );

      // ✅ Use utility functions for safe property access
      const { currentPeriodStart, currentPeriodEnd } = getSubscriptionPeriods(finalSubscription);
      const cancelAtPeriodEnd = getCancelAtPeriodEnd(finalSubscription);
      const newPriceIdFinal = finalSubscription.items.data[0]?.price.id;

      console.log('✅ Subscription plan updated successfully:', {
        id: finalSubscription.id,
        status: finalSubscription.status,
        currentPeriodStart: currentPeriodStart > 0 ? new Date(currentPeriodStart * 1000).toISOString() : 'Missing',
        currentPeriodEnd: currentPeriodEnd > 0 ? new Date(currentPeriodEnd * 1000).toISOString() : 'Missing',
        cancelAtPeriodEnd,
        oldPriceId: currentPriceId,
        newPriceId: newPriceIdFinal,
        periodsValid: currentPeriodStart > 0 && currentPeriodEnd > 0
      });

      return finalSubscription;
      
    } catch (error) {
      console.error('❌ Error updating subscription plan:', error);
      throw error;
    }
  }

  async listActivePrices(): Promise<any> {
    try {
      const prices = await stripe.prices.list({
        active: true,
        lookup_keys: ["yearly", "monthly"],
        expand: ["data.product"],
      });

      const formattedPrices = prices.data.map((price) => {
        const product = price.product as Stripe.Product;

        return {
          lookupKey: price.lookup_key,
          name: product.name,
          description: product.description,
          priceId: price.id,
          productId: product.id,
          interval: price.recurring?.interval,
          amount: (price.unit_amount ?? 0) / 100,
          currency: price.currency.toUpperCase(),
        };
      });

      return {
        success: true,
        message: "Prices retrieved successfully",
        data: formattedPrices,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      console.error('❌ Error listing active prices:', error);
      throw error;
    }
  }

  async createCustomerPortalSession(
    customerId: string,
    returnUrl: string
  ): Promise<string> {
    try {
      const session = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: returnUrl,
      });

      console.log('✅ Customer portal session created:', session.id);
      return session.url;
    } catch (error) {
      console.error('❌ Error creating customer portal session:', error);
      throw error;
    }
  }
}

// ✅ Utility functions for safe operations
export class StripeUtils {
  static async safePayInvoice(invoiceId: string): Promise<{
    invoice: Stripe.Invoice | null;
    paymentIntent: Stripe.PaymentIntent | null;
    error: string | null;
  }> {
    try {
      const invoice = await stripe.invoices.pay(invoiceId, {
        expand: ['payment_intent']
      }) as Stripe.Invoice & {
        payment_intent?: Stripe.PaymentIntent | string | null;
      };

      let paymentIntent: Stripe.PaymentIntent | null = null;
      
      if (invoice.payment_intent) {
        if (typeof invoice.payment_intent === 'string') {
          paymentIntent = await stripe.paymentIntents.retrieve(invoice.payment_intent);
        } else {
          paymentIntent = invoice.payment_intent;
        }
      }

      return { invoice, paymentIntent, error: null };
    } catch (error: any) {
      console.error('Error paying invoice:', error);
      return { 
        invoice: null, 
        paymentIntent: null, 
        error: error.message || 'Unknown error' 
      };
    }
  }

  static getInvoiceId(subscription: Stripe.Subscription): string | null {
    if (!subscription.latest_invoice) return null;
    
    return typeof subscription.latest_invoice === 'string'
      ? subscription.latest_invoice
      : (subscription.latest_invoice.id ?? null);
  }

  static isActiveSubscription(subscription: Stripe.Subscription): boolean {
    return ['active', 'trialing'].includes(subscription.status);
  }

  static requiresPaymentAction(subscription: Stripe.Subscription): boolean {
    const paymentInfo = extractPaymentIntent(subscription);
    return paymentInfo.status === 'requires_action' || 
           paymentInfo.status === 'requires_payment_method';
  }
}