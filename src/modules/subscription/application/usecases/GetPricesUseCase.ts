// src/application/usecases/GetPricesUseCase.ts
import { IStripeService } from '../../domain/services/IStripe.service';

export class GetPricesUseCase {
  constructor(
    private readonly stripeService: IStripeService
  ) {}

  public async execute() {
    try {
      const prices = await this.stripeService.listActivePrices();
      return prices;
    } catch (error) {
      throw new Error(`Failed to fetch prices: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}