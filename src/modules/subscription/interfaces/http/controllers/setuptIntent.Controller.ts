// src/infrastructure/controllers/PaymentController.ts
import { Request, Response } from 'express';
import { handleError, handleSuccess } from '../../../../../utils/errorHandler';
import { CreateSetuptIntentUseCase } from '../../../application/usecases/CreateSetupIntentUseCase';

export class PaymentController {
  constructor(
    private createPaymentIntentUseCase: CreateSetuptIntentUseCase
  ) {}

  async createSetupIntent(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      const { plan } = req.body; // Plan is now optional

      if (!userId) {
        res.status(400).json({ error: 'userId is required' });
        return;
      }

      const result = await this.createPaymentIntentUseCase.execute({
        userId,
        ...(plan && { plan }) // Only include plan if provided
      });

      handleSuccess(res, result, 'Setup intent created', 201);
    } catch (error) {
      handleError(res, error);
    }
  }
}