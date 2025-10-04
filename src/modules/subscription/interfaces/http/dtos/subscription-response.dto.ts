export interface SubscriptionResponseDto {
  id: string;
  status: string;
  planType: string;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
}