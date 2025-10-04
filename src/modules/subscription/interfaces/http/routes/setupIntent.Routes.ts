// src/infrastructure/routes/paymentRoutes.ts
import express from 'express';
import { StripeService } from '../../../infrastructure/services/stripe.service';
import { PaymentController } from '../controllers/setuptIntent.Controller';
import { authMiddleware } from '../../../../../middleware/auth.middleware';
import { CreateSetuptIntentUseCase } from '../../../application/usecases/CreateSetupIntentUseCase';

const router = express.Router();
const stripeService = new StripeService();
const paymentController = new PaymentController(
  new CreateSetuptIntentUseCase(stripeService)
);

router.post(
  '/create-setup-intent',
  authMiddleware,
  paymentController.createSetupIntent.bind(paymentController)
);

export default router;