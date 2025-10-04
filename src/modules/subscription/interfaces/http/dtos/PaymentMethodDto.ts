export interface CreatePaymentMethodDto {
  userId: string;
  setAsDefault?: boolean;
}

export interface SetDefaultPaymentMethodDto {
  userId: string;
  paymentMethodId: string;
}

export interface PaymentMethodResponseDto {
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  isDefault: boolean;
  createdAt: Date;
}