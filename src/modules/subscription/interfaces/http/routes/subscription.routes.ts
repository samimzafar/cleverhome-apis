// src/infrastructure/routes/subscriptionRoutes.ts
import express from 'express';
import { SubscriptionController } from '../controllers/subscription.controller';
import { StripeService } from '../../../infrastructure/services/stripe.service';
import { CreateSubscriptionUseCase } from '../../../application/usecases/create-subscription.usecase';
import { CancelSubscriptionUseCase } from '../../../application/usecases/cancel-subscription.usecase';
import { GetSubscriptionUseCase } from '../../../application/usecases/GetSubscriptionUseCase';
import { ListInvoicesUseCase } from '../../../application/usecases/ListInvoicesUseCase';
import { authMiddleware } from '../../../../../middleware/auth.middleware';
import { PrismaSubscriptionRepository } from '../../../infrastructure/repositories/prisma-subscription.repository';
import { PrismaUserRepository } from '../../../../user/infrastructure/repositories/prisma-user.repository';
import { GetPricesUseCase } from '../../../application/usecases/GetPricesUseCase';
import { UpdateSubscriptionPlanUseCase } from '../../../application/usecases/UpdateSubscriptionPlanUseCase';
import { CreateCustomerPortalUseCase } from '../../../application/usecases/CreateCustomerPortalSessionUseCase';
import { CheckSubscriptionStatusUseCase } from '../../../application/usecases/CheckSubscriptionStatus.usecase';
import { getSubscriptionStatus } from '../controllers/revenueCat.controller';


const router = express.Router();
const stripeService = new StripeService();
const subscriptionRepository = new PrismaSubscriptionRepository();
const userRepository = new PrismaUserRepository();

const subscriptionController = new SubscriptionController(
  new CreateSubscriptionUseCase(stripeService, subscriptionRepository),
  new CancelSubscriptionUseCase(stripeService, subscriptionRepository, userRepository),
  new GetSubscriptionUseCase(stripeService),
  new ListInvoicesUseCase(stripeService),
  new GetPricesUseCase(stripeService),
  new UpdateSubscriptionPlanUseCase(stripeService,subscriptionRepository),
  new CreateCustomerPortalUseCase(stripeService),
  new CheckSubscriptionStatusUseCase(stripeService)
);


// RevenueCat routes
router.get('/me', authMiddleware,getSubscriptionStatus);


router.get('/prices', authMiddleware, subscriptionController.getPrices.bind(subscriptionController));
// Subscription routes

// CREATE SUBSCRIPTION API
router.post('/', authMiddleware, subscriptionController.createSubscription.bind(subscriptionController));

// UPDATE SUBSCRIPTION PLAN API
router.put(
  '/update-plan',
  authMiddleware,
  subscriptionController.updateSubscriptionPlan.bind(subscriptionController)
);

// CANCEL SUBSCRIPTION API
router.delete('/cancel', authMiddleware, subscriptionController.cancelSubscription.bind(subscriptionController));

//GET SUBSCRIPTION API
router.get('/', authMiddleware, subscriptionController.getSubscription.bind(subscriptionController));
router.get('/invoices', authMiddleware, subscriptionController.listInvoices.bind(subscriptionController));

router.post(
  '/customer-portal',
  authMiddleware,
  subscriptionController.createCustomerPortal.bind(subscriptionController)
);

router.get(
  '/check-status/:subscriptionId',
  authMiddleware,
  subscriptionController.checkSubscriptionStatus.bind(subscriptionController)
);
export default router;