import { stripe, STRIPE_CONFIG, getPlanFromPriceId } from '../../../../config/Stripe/stripe';
import { prisma } from '../../../../config/Prisma/prisma';
import Stripe from 'stripe';

export class WebhookService {
  async handleWebhook(body: Buffer, signature: string): Promise<void> {
    let event: Stripe.Event;

    try {
      event = stripe.webhooks.constructEvent(body, signature, STRIPE_CONFIG.webhookSecret);
    } catch (err) {
      console.error('Webhook signature verification failed:', err);
      throw new Error('Webhook signature verification failed');
    }

    console.log(`🔔 Received webhook: ${event.type}`);

    switch (event.type) {
      case 'customer.subscription.created':
        await this.handleSubscriptionCreated(event.data.object as Stripe.Subscription);
        break;
      case 'customer.subscription.updated':
        await this.handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
        break;
      case 'customer.subscription.deleted':
        await this.handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;
      case 'invoice.payment_succeeded':
        await this.handlePaymentSucceeded(event.data.object as Stripe.Invoice);
        break;
      case 'invoice.payment_failed':
        await this.handlePaymentFailed(event.data.object as Stripe.Invoice);
        break;
      default:
        console.log(`⚠️ Unhandled event type: ${event.type}`);
    }
  }

  private async handleSubscriptionCreated(subscription: Stripe.Subscription): Promise<void> {
    const userId = subscription.metadata.userId;
    if (!userId) {
      console.error('No userId in subscription metadata');
      return;
    }

    const planType = getPlanFromPriceId(subscription.items.data[0].price.id);

    // Type assertion to handle different Stripe SDK versions
    const sub = subscription as any;

    try {
      await prisma.subscription.create({
        data: {
          userId,
          stripeSubscriptionId: subscription.id,
          stripePriceId: subscription.items.data[0].price.id,
          status: subscription.status,
          currentPeriodStart: new Date((sub.current_period_start || sub.currentPeriodStart) * 1000),
          currentPeriodEnd: new Date((sub.current_period_end || sub.currentPeriodEnd) * 1000),
          cancelAtPeriodEnd: sub.cancel_at_period_end || sub.cancelAtPeriodEnd
        }
      });

      // Update user plan - Fixed method signature
      await this.updateUserPlan(subscription.customer as string, 'pro', planType);
      console.log(`✅ Created subscription for user ${userId} with plan type ${planType}`);
    } catch (error) {
      console.error('Failed to create subscription:', error);
      throw error;
    }
  }
private async handleSubscriptionUpdated(subscription: Stripe.Subscription): Promise<void> {
  const planType = getPlanFromPriceId(subscription.items.data[0].price.id);
  const sub = subscription as any;

  // ✅ Parse current period dates (UNIX timestamps → JS Date)
  const currentPeriodStart = sub.current_period_start
    ? new Date(sub.current_period_start * 1000)
    : null;

  const currentPeriodEnd = sub.current_period_end
    ? new Date(sub.current_period_end * 1000)
    : null;

  // ❌ If period data is missing, log and return
  if (!currentPeriodStart || !currentPeriodEnd) {
    console.error('❌ Missing current period dates in subscription update');
    return;
  }

  try {
    // ✅ Update subscription in DB
    await prisma.subscription.update({
      where: { stripeSubscriptionId: subscription.id },
      data: {
        status: subscription.status,
        stripePriceId: subscription.items.data[0].price.id,
        currentPeriodStart,
        currentPeriodEnd,
        cancelAtPeriodEnd: subscription.cancel_at_period_end ?? false
      }
    });

    // ✅ Decide what current plan to assign
    const isActive = ['active', 'trialing'].includes(subscription.status);
    const currentPlan: 'pro' | 'free' = isActive ? 'pro' : 'free';

    // ✅ Update user plan data
    await prisma.user.update({
      where: { stripeCustomerId: subscription.customer as string },
      data: {
        currentPlan,
        planType: currentPlan === 'pro' ? planType : null,
        // 🆕 Set planExpiresAt if canceled
        ...(subscription.cancel_at_period_end && {
          planExpiresAt: currentPeriodEnd
        }),
        // 🧹 Clear planExpiresAt if subscription renewed or reactivated
        ...(!subscription.cancel_at_period_end && {
          planExpiresAt: null
        })
      }
    });

    console.log(
      `✅ Updated subscription ${subscription.id} — Status: ${subscription.status}, Plan: ${currentPlan}${subscription.cancel_at_period_end ? ', will cancel at end of period' : ''}`
    );
  } catch (error) {
    console.error('❌ Failed to update subscription:', error);
    throw error;
  }
}


  private async handleSubscriptionDeleted(subscription: Stripe.Subscription): Promise<void> {
    try {
      await prisma.subscription.update({
      where: { stripeSubscriptionId: subscription.id },
      data: { status: 'canceled' } // or 'deleted'
   });
      // Downgrade to free plan
      await this.updateUserPlan(subscription.customer as string, 'free', null);
      console.log(`✅ Deleted subscription ${subscription.id}, downgraded to free`);
    } catch (error) {
      console.error('Failed to delete subscription:', error);
      throw error;
    }
  }

  private async handlePaymentSucceeded(invoice: Stripe.Invoice): Promise<void> {
    const inv = invoice as any;
    if (inv.subscription) {
      try {
        // Clear any grace period
        await prisma.user.update({
          where: { stripeCustomerId: invoice.customer as string },
          data: { planExpiresAt: null }
        });
        console.log(`✅ Payment succeeded, cleared grace period`);
      } catch (error) {
        console.error('Failed to clear grace period:', error);
      }
    }
  }

  private async handlePaymentFailed(invoice: Stripe.Invoice): Promise<void> {
    const inv = invoice as any;
    if (inv.subscription) {
      try {
        // Implement grace period
        const gracePeriodEnd = new Date();
        gracePeriodEnd.setDate(gracePeriodEnd.getDate() + STRIPE_CONFIG.gracePeriodDays);

        const user = await prisma.user.update({
          where: { stripeCustomerId: invoice.customer as string },
          data: { planExpiresAt: gracePeriodEnd }
        });

        console.log(`⚠️ Payment failed for user ${user.email}. Grace period until ${gracePeriodEnd}`);
      } catch (error) {
        console.error('Failed to set grace period:', error);
      }
    }
  }

  // 🔧 FIXED: Corrected method signature and implementation
  private async updateUserPlan(
    stripeCustomerId: string, 
    currentPlan: 'free' | 'pro', 
    planType: string | null = null
  ): Promise<void> {
    try {
      await prisma.user.update({
        where: { stripeCustomerId },
        data: { 
          currentPlan,
          planType: currentPlan === 'pro' ? planType : null
        }
      });
      console.log(`✅ Updated user plan to ${currentPlan}${planType ? ` (${planType})` : ''}`);
    } catch (error) {
      console.error('Failed to update user plan:', error);
      throw error;
    }
  }
}