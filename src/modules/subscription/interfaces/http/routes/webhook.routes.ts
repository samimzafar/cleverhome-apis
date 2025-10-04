// src/interfaces/routes/webhook.ts
import express, { Request, Response } from 'express';
import { WebhookService } from '../../../infrastructure/webhooks/stripeWebhook';

const router = express.Router();
const webhookService = new WebhookService();

// Stripe requires raw body to verify signature
router.post(
  '/stripe',
  express.raw({ type: 'application/json' }),
  async (req: Request, res: Response) => {
    try {
      const signature = req.headers['stripe-signature'] as string;
      const body = req.body as Buffer;

      await webhookService.handleWebhook(body, signature);

      res.status(200).send('✅ Webhook processed');
    } catch (err) {
      console.error('Webhook handler error:', err);
      res.status(400).send('Webhook error');
    }
  }
);

export default router;
