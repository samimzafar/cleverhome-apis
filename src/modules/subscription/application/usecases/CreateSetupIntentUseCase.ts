// src/application/usecases/CreatePaymentIntentUseCase.ts
import { IStripeService } from '../../domain/services/IStripe.service';
import { prisma } from '../../../../config/Prisma/prisma';
import { APP_CONSTANTS } from '../../../../constants/AppConstant/app.constants';

export interface CreateSetupIntentRequest {
  userId: string;
  plan?: 'monthly' | 'yearly'; // Make plan optional since we're doing setup intent
}

export class CreateSetuptIntentUseCase {
  constructor(private stripeService: IStripeService) {}

  async execute(request: CreateSetupIntentRequest) {
    const user = await prisma.user.findUnique({
      where: { id: request.userId }
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Create or retrieve Stripe customer
    let customerId = user.stripeCustomerId;
    if (!customerId) {
      customerId = await this.stripeService.createOrRetrieveCustomer(
        user.id,
        user.email,
        `${user.firstName} ${user.lastName}`.trim()
      );
    }

    // Create ephemeral key (🔑 NEW)
    const ephemeralKey = await this.stripeService.createEphemeralKey(customerId);

    // Create setup intent
    const setupIntent = await this.stripeService.createSetupIntent(customerId, {
      metadata: {
        userId: request.userId,
        ...(request.plan && { plan: request.plan }),
        createdAt: new Date().toISOString()
      }
    });

    return {
      clientSecret: setupIntent.client_secret,
      setupIntentId: setupIntent.id,
      customerId,
      ephemeralKeySecret: ephemeralKey.secret, // ✅ Return this
      ...(setupIntent.payment_method && { paymentMethod: setupIntent.payment_method })
    };
  }
}
