import { PaymentProvider, PaymentStatus } from "@prisma/client";

export type PaymentIntent = {
  provider: PaymentProvider;
  amountInCents: number;
  currency: string;
  appointmentId: string;
  expiresAt?: Date;
};

export type PaymentIntentResult = {
  status: PaymentStatus;
  paymentId?: string;
  paymentLinkUrl?: string;
  externalReference?: string;
};

export interface PaymentProviderAdapter {
  createPaymentIntent(input: PaymentIntent): Promise<PaymentIntentResult>;
  handleWebhook(payload: unknown): Promise<void>;
}
