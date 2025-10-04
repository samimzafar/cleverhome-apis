import { Request, Response } from 'express';
import { z } from 'zod';

export class ApiResponse {
  static success<T>(res: Response, data: T, message: string = 'Success', statusCode: number = 200): void {
    res.status(statusCode).json({
      success: true,
      message,
      data,
      timestamp: new Date().toISOString(),
      code: statusCode
    });
  }

  static error(
    res: Response,
    error: Error | string,
    statusCode: number = 400,
    details?: Record<string, any>
  ): void {
    const message = error instanceof Error ? error.message : error;
    res.status(statusCode).json({
      success: false,
      message,
      error: {
        code: statusCode,
        details
      },
      timestamp: new Date().toISOString()
    });
  }
}

// Common validation schemas
export const PaymentValidation = {
  setupIntent: z.object({
    plan: z.enum(['monthly', 'yearly']).optional(),
    metadata: z.record(z.string()).optional()
  }),

  subscription: z.object({
    plan: z.enum(['monthly', 'yearly']),
    paymentMethodId: z.string().min(1),
    customerId: z.string().min(1),
    metadata: z.record(z.string()).optional()
  }),

  updatePlan: z.object({
    newPriceId: z.string().min(1),
    customerId: z.string().min(1)
  }),

  cancelSubscription: z.object({
    subscriptionId: z.string().min(1),
    cancelAtPeriodEnd: z.boolean().default(true)
  })
};
