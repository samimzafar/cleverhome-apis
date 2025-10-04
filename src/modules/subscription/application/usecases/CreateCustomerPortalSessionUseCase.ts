import { IStripeService } from "../../domain/services/IStripe.service";

// Correct filename: CreateCustomerPortalUseCase.ts
export class CreateCustomerPortalUseCase {
    constructor(private stripeService: IStripeService) {}
  
    async execute(customerId: string, returnUrl: string): Promise<string> {
      return this.stripeService.createCustomerPortalSession(customerId, returnUrl);
    }
  }
  