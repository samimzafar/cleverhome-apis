// src/application/usecases/create-subscription.usecase.ts - FIXED VERSION
import { IStripeService } from '../../domain/services/IStripe.service';
import { ISubscriptionRepository } from '../../domain/repositories/subscription.repository';
import { Subscription, SubscriptionStatus } from '../../domain/entities/subscription.entity';
import { prisma } from '../../../../config/Prisma/prisma';
import { APP_CONSTANTS } from '../../../../constants/AppConstant/app.constants';
import Stripe from 'stripe';
import { 
  ExtendedSubscription, 
  extractPaymentIntent, 
  getSubscriptionPeriods,
  getCancelAtPeriodEnd 
} from '../../../../types/stripe-expanded.types';

export interface CreateSubscriptionRequest {
  userId: string;
  plan: 'monthly' | 'yearly';
  paymentMethodId: string;
}

export interface CreateSubscriptionResponse {
  subscriptionId: string;
  status: string;
  message: string;
  isSuccessful: boolean;
  requiresAction: boolean;
  requiresNewPaymentMethod: boolean;
  isProcessing: boolean;
  paymentIntent?: {
    id: string;
    status: string;
    clientSecret: string;
  };
  subscription?: any;
}

export class CreateSubscriptionUseCase {
  constructor(
    private stripeService: IStripeService,
    private subscriptionRepository: ISubscriptionRepository
  ) {}

  async execute(request: CreateSubscriptionRequest): Promise<CreateSubscriptionResponse> {
    try {
      console.log('🚀 Creating subscription for user:', request.userId);

      // 1. Get user data
      const user = await prisma.user.findUnique({
        where: { id: request.userId },
      });

      if (!user) {
        throw new Error('User not found');
      }

      // 2. Create or get Stripe customer
      let customerId = user.stripeCustomerId;
      if (!customerId) {
        customerId = await this.stripeService.createOrRetrieveCustomer(
          user.id,
          user.email,
          `${user.firstName} ${user.lastName}`.trim()
        );
      }

      // 3. Get price ID based on plan
      const priceId = request.plan === 'monthly' 
        ? APP_CONSTANTS.STRIPE_MONTHLY_PRICE_ID 
        : APP_CONSTANTS.STRIPE_YEARLY_PRICE_ID;

      if (!priceId) {
        throw new Error('Stripe price ID is not defined for the selected plan.');
      }

      console.log('💰 Using price ID:', priceId, 'for plan:', request.plan);

      // 4. Create subscription
      const stripeSubscription = await this.stripeService.createSubscription({
        customerId,
        priceId,
        paymentMethodId: request.paymentMethodId,
        metadata: {
          userId: request.userId,
          plan: request.plan,
          createdAt: new Date().toISOString()
        }
      });

      console.log('📊 Stripe subscription created:', {
        id: stripeSubscription.id,
        status: stripeSubscription.status
      });

      // 5. Extract payment intent information
      const paymentIntentInfo = this.extractPaymentIntentInfo(stripeSubscription);

      console.log('💳 Payment intent info:', paymentIntentInfo);

      // 6. Save subscription to database
      await this.saveSubscriptionToDatabase(stripeSubscription, request.userId);

      // 7. Update user plan
      await this.updateUserPlan(request.userId, request.plan, stripeSubscription.status);

      // 8. Build response based on subscription status
      return this.buildResponse(stripeSubscription, paymentIntentInfo);

    } catch (error) {
      console.error('❌ Subscription creation failed:', error);
      throw error;
    }
  }

  // ✅ NEW: Extract payment intent information from subscription
  private extractPaymentIntentInfo(subscription: Stripe.Subscription): {
    hasPaymentIntent: boolean;
    paymentIntentId?: string;
    paymentIntentStatus?: string;
    clientSecret?: string;
  } {
    const result = extractPaymentIntent(subscription);
    
    return {
      hasPaymentIntent: result.hasPaymentIntent,
      paymentIntentId: result.paymentIntentId || undefined,
      paymentIntentStatus: result.status || undefined,
      clientSecret: result.clientSecret || undefined
    };
  }

  // ✅ IMPROVED: Save subscription to database with duplicate handling
  private async saveSubscriptionToDatabase(stripeSubscription: Stripe.Subscription, userId: string): Promise<void> {
    try {
      console.log('💾 Saving subscription to database:', {
        stripeSubscriptionId: stripeSubscription.id,
        userId,
        status: stripeSubscription.status
      });

      // ✅ Check if subscription already exists (webhooks might have created it)
      const existingSubscription = await this.subscriptionRepository.findByStripeSubscriptionId(stripeSubscription.id);
      
      if (existingSubscription) {
        console.log('✅ Subscription already exists in database, skipping creation');
        
        // Optionally update if status is different
        if (existingSubscription.status !== stripeSubscription.status) {
          console.log('🔄 Updating existing subscription status');
          await this.subscriptionRepository.updateByStripeSubscriptionId(stripeSubscription.id, {
            status: stripeSubscription.status as SubscriptionStatus
          });
        }
        return;
      }

      // ✅ Use type-safe period extraction
      const periods = getSubscriptionPeriods(stripeSubscription);
      const cancelAtPeriodEnd = getCancelAtPeriodEnd(stripeSubscription);
      
      const subscription = new Subscription(
        '', // ✅ FIXED: Pass empty string - Prisma will auto-generate
        userId,
        stripeSubscription.id,
        stripeSubscription.items.data[0].price.id,
        stripeSubscription.status as SubscriptionStatus,
        new Date(periods.currentPeriodStart * 1000),
        new Date(periods.currentPeriodEnd * 1000),
        cancelAtPeriodEnd,
        new Date(),
        new Date()
      );

      await this.subscriptionRepository.create(subscription);
      console.log('✅ Subscription saved to database successfully');
      
    } catch (error: any) {
      console.error('❌ Failed to save subscription to database:', error);
      
      // ✅ Don't throw for duplicate errors - subscription exists in Stripe
      if (error.code === 'P2002' || error.message?.includes('already exists')) {
        console.log('⚠️ Subscription already exists, continuing...');
        return;
      }
      
      // For other errors, log but don't fail the entire operation
      console.error('⚠️ Non-critical database error, subscription still exists in Stripe');
    }
  }

  // ✅ NEW: Update user plan
  private async updateUserPlan(userId: string, plan: string, subscriptionStatus: string): Promise<void> {
    try {
      const isActive = ['active', 'trialing'].includes(subscriptionStatus);
      
      await prisma.user.update({
        where: { id: userId },
        data: {
          currentPlan: isActive ? 'pro' : 'free',
          planType: isActive ? plan : null,
          planExpiresAt: null // Clear any existing expiration
        }
      });

      console.log('✅ User plan updated to:', isActive ? 'pro' : 'free');
    } catch (error) {
      console.error('❌ Failed to update user plan:', error);
      // Don't throw here - subscription exists in Stripe
    }
  }

  // ✅ NEW: Build appropriate response based on subscription status
  private buildResponse(
    subscription: Stripe.Subscription, 
    paymentIntentInfo: any
  ): CreateSubscriptionResponse {
    // ✅ FIXED: Use type-safe period and cancel extraction
    const periods = getSubscriptionPeriods(subscription);
    const cancelAtPeriodEnd = getCancelAtPeriodEnd(subscription);
    
    const baseResponse = {
      subscriptionId: subscription.id,
      status: subscription.status,
      subscription: {
        id: subscription.id,
        status: subscription.status,
        currentPeriodStart: new Date(periods.currentPeriodStart * 1000),
        currentPeriodEnd: new Date(periods.currentPeriodEnd * 1000),
        cancelAtPeriodEnd
      }
    };

    switch (subscription.status) {
      case 'incomplete':
        if (paymentIntentInfo.hasPaymentIntent && paymentIntentInfo.clientSecret) {
          return {
            ...baseResponse,
            message: 'Subscription created. Payment confirmation required.',
            isSuccessful: false,
            requiresAction: true,
            requiresNewPaymentMethod: false,
            isProcessing: false,
            paymentIntent: {
              id: paymentIntentInfo.paymentIntentId!,
              status: paymentIntentInfo.paymentIntentStatus!,
              clientSecret: paymentIntentInfo.clientSecret
            }
          };
        } else {
          return {
            ...baseResponse,
            message: 'Subscription creation failed. Payment method required.',
            isSuccessful: false,
            requiresAction: false,
            requiresNewPaymentMethod: true,
            isProcessing: false
          };
        }

      case 'incomplete_expired':
        return {
          ...baseResponse,
          message: 'Subscription expired. Please try again with a new payment method.',
          isSuccessful: false,
          requiresAction: false,
          requiresNewPaymentMethod: true,
          isProcessing: false
        };

      case 'active':
        return {
          ...baseResponse,
          message: 'Subscription created successfully!',
          isSuccessful: true,
          requiresAction: false,
          requiresNewPaymentMethod: false,
          isProcessing: false
        };

      case 'trialing':
        return {
          ...baseResponse,
          message: 'Free trial started successfully!',
          isSuccessful: true,
          requiresAction: false,
          requiresNewPaymentMethod: false,
          isProcessing: false
        };

      default:
        return {
          ...baseResponse,
          message: `Subscription status: ${subscription.status}`,
          isSuccessful: false,
          requiresAction: false,
          requiresNewPaymentMethod: false,
          isProcessing: true
        };
    }
  }
}