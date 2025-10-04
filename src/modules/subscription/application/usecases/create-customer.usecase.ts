import { IStripeService } from '../../domain/services/IStripe.service';
import { IUserRepository } from '../../../user/domain/repositories/user.repository';

export interface CreateCustomerRequest {
  userId: string;
  email: string;
  name?: string;
}

export class CreateCustomerUseCase {
  constructor(
    private stripeService: IStripeService,
    private userRepository: IUserRepository
  ) {
    if (!stripeService) throw new Error('StripeService is required');
    if (!userRepository) throw new Error('UserRepository is required');
  }

  async execute(request: CreateCustomerRequest): Promise<{ customerId: string }> {
    // Check if user exists
    const existingUser = await this.userRepository.findById(request.userId);
    
    if (!existingUser) {
      throw new Error('User not found');
    }

    // Check if user already has a customer ID
    if (existingUser.stripeCustomerId) {
      throw new Error('Customer already exists for this user');
    }

    // Check if another user with this email already has a customer
    const userWithSameEmail = await this.userRepository.findByEmail(request.email);
    
    if (userWithSameEmail && userWithSameEmail.id !== request.userId && userWithSameEmail.stripeCustomerId) {
      throw new Error('Customer already exists for this email');
    }

    // Additional check: Query database for any existing stripeCustomerId with this email
    // This handles edge cases where Stripe customer exists but user record is inconsistent
    const existingCustomerByEmail = await this.stripeService.findCustomerByEmail(request.email);
    
    if (existingCustomerByEmail) {
      throw new Error('Customer already exists for this email');
    }

    // Create customer in Stripe
    const customerId = await this.stripeService.createOrRetrieveCustomer(
      request.userId,
      request.email,
      request.name
    );

    // Save customer ID to database
    await this.userRepository.updateStripeCustomerId(request.userId, customerId);

    return { customerId };
  }
}