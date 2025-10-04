// src/infrastructure/controllers/SubscriptionController.ts
import { Request, Response } from 'express';
import { handleError, handleSuccess } from '../../../../../utils/errorHandler';
import { CreateSubscriptionUseCase } from '../../../application/usecases/create-subscription.usecase';
import { CancelSubscriptionUseCase } from '../../../application/usecases/cancel-subscription.usecase';
import { GetSubscriptionUseCase } from '../../../application/usecases/GetSubscriptionUseCase';
import { ListInvoicesUseCase } from '../../../application/usecases/ListInvoicesUseCase';
import { GetPricesUseCase } from '../../../application/usecases/GetPricesUseCase';
import { UpdateSubscriptionPlanUseCase } from '../../../application/usecases/UpdateSubscriptionPlanUseCase';
import { prisma } from '../../../../../config/Prisma/prisma';
import { APP_CONSTANTS } from '../../../../../constants/AppConstant/app.constants';
import { CreateCustomerPortalUseCase } from '../../../application/usecases/CreateCustomerPortalSessionUseCase';
import { CheckSubscriptionStatusUseCase } from '../../../application/usecases/CheckSubscriptionStatus.usecase';

export class SubscriptionController {
  constructor(
    private createSubscriptionUseCase: CreateSubscriptionUseCase,
    private cancelSubscriptionUseCase: CancelSubscriptionUseCase,
    private getSubscriptionUseCase: GetSubscriptionUseCase,
    private listInvoicesUseCase: ListInvoicesUseCase,
    private getPricesUseCase: GetPricesUseCase,
    private updateSubscriptionPlanUseCase: UpdateSubscriptionPlanUseCase,
    private createCustomerPortalUseCase: CreateCustomerPortalUseCase,
    private checkSubscriptionStatusUseCase: CheckSubscriptionStatusUseCase
  ) {}

   async getPrices(req: Request, res: Response): Promise<void> {
    try {
      const result = await this.getPricesUseCase.execute();
      handleSuccess(res, result.data, 'Prices retrieved successfully');
    } catch (error) {
      handleError(res, error);
    }
  }
// Updated createSubscription method in SubscriptionController
async createSubscription(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    const { plan, paymentMethodId } = req.body;

    // Validation
    if (!userId) {
      res.status(400).json({ 
        success: false,
        error: 'userId is required' 
      });
      return;
    }

    if (!paymentMethodId) {
      res.status(400).json({ 
        success: false,
        error: 'paymentMethodId is required' 
      });
      return;
    }

    if (!plan || !['monthly', 'yearly'].includes(plan)) {
      res.status(400).json({ 
        success: false,
        error: 'plan must be either "monthly" or "yearly"' 
      });
      return;
    }

    console.log('🚀 Creating subscription:', { userId, plan, paymentMethodId });

    // Execute use case
    const result = await this.createSubscriptionUseCase.execute({
      userId,
      plan,
      paymentMethodId
    });

    console.log('📊 Subscription creation result:', {
      subscriptionId: result.subscriptionId,
      status: result.status,
      isSuccessful: result.isSuccessful,
      requiresAction: result.requiresAction,
      hasPaymentIntent: !!result.paymentIntent
    });

    // Handle different response scenarios
    if (result.requiresNewPaymentMethod) {
      res.status(400).json({
        success: false,
        message: result.message,
        data: result,
        error: {
          code: 'payment_failed',
          type: 'requires_payment_method'
        }
      });
      return;
    }

    if (result.requiresAction && result.paymentIntent) {
      res.status(200).json({
        success: true,
        message: result.message,
        data: {
          subscription: result.subscription,
          paymentIntent: {
            id: result.paymentIntent.id,
            clientSecret: result.paymentIntent.clientSecret,
            status: result.paymentIntent.status
          },
          requiresAction: true,
          nextAction: {
            type: 'confirm_payment',
            instruction: 'Use the clientSecret with confirmPayment() in your React Native app'
          }
        }
      });
      return;
    }

    if (result.isProcessing) {
      res.status(202).json({
        success: true,
        message: result.message,
        data: result,
        processing: true
      });
      return;
    }

    // Success case
    const statusCode = result.isSuccessful ? 201 : 200;
    res.status(statusCode).json({
      success: true,
      message: result.message,
      data: result
    });
    
  } catch (error) {
    console.error('❌ Subscription creation error:', error);
    
    // Handle specific Stripe errors
    if (error && typeof error === 'object' && 'type' in error) {
      const stripeError = error as any;
      
      switch (stripeError.type) {
        case 'StripeCardError':
          res.status(402).json({
            success: false,
            message: 'Your card was declined.',
            error: {
              code: 'card_declined',
              type: 'payment_error',
              details: stripeError.message
            }
          });
          return;
          
        case 'StripeInvalidRequestError':
          res.status(400).json({
            success: false,
            message: 'Invalid request to payment processor.',
            error: {
              code: 'invalid_request',
              type: 'validation_error',
              details: stripeError.message
            }
          });
          return;
      }
    }
    
    // Generic error handling
    handleError(res, error);
  }
}
async updateSubscriptionPlan(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    const { newPriceId } = req.body;

    if (!userId || !newPriceId) {
      res.status(400).json({ error: 'userId and newPriceId are required' });
      return;
    }

    const result = await this.updateSubscriptionPlanUseCase.execute({
      userId,
      newPriceId
    });

    handleSuccess(res, result, 'Subscription plan updated successfully');
  } catch (error) {
    handleError(res, error);
  }
}
 
async cancelSubscription(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(400).json({ error: 'userId is required' });
      return;
    }

    const result = await this.cancelSubscriptionUseCase.execute(userId);

    handleSuccess(res, result, 'Subscription canceled successfully');
  } catch (error) {
    handleError(res, error);
  }
}

  async getSubscription(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;

      if (!userId) {
        res.status(400).json({ error: 'userId is required' });
        return;
      }

      const result = await this.getSubscriptionUseCase.execute({
        userId
      });

      handleSuccess(res, result, 'Subscription retrieved successfully');
    } catch (error) {
      handleError(res, error);
    }
  }

  async listInvoices(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      const { limit } = req.query;

      if (!userId) {
        res.status(400).json({ error: 'userId is required' });
        return;
      }

      const result = await this.listInvoicesUseCase.execute({
        userId,
        limit: limit ? Number(limit) : 10
      });

      handleSuccess(res, result, 'Invoices retrieved successfully');
    } catch (error) {
      handleError(res, error);
    }
  }

  async createCustomerPortal(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      const returnUrl = req.body.returnUrl || APP_CONSTANTS.FRONTEND_URL;

      if (!userId) {
        res.status(400).json({ error: 'userId is required' });
        return;
      }

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { stripeCustomerId: true }
      });

      if (!user?.stripeCustomerId) {
        res.status(400).json({ error: 'User does not have a Stripe customer ID' });
        return;
      }

      const portalUrl = await this.createCustomerPortalUseCase.execute(
        user.stripeCustomerId, 
        returnUrl              
        );

      res.status(200).json({ url: portalUrl });
    } catch (error) {
      handleError(res, error);
    }
  }

  async checkSubscriptionStatus(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    const { subscriptionId } = req.params;

    if (!userId || !subscriptionId) {
      res.status(400).json({ error: 'userId and subscriptionId are required' });
      return;
    }

    const result = await this.checkSubscriptionStatusUseCase.execute({
      userId,
      subscriptionId
    });

    handleSuccess(res, result, 'Subscription status checked');
  } catch (error) {
    handleError(res, error);
  }
}


}