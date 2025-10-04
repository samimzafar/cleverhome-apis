export interface CreateSubscriptionDto {
  userId: string;
  email: string;
  plan: 'monthly' | 'yearly';
  name?: string;
}