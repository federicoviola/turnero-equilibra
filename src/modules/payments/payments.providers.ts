import { PaymentProvider, PaymentStatus } from "@prisma/client";
import type { PaymentIntent, PaymentIntentResult, PaymentProviderAdapter } from "./payments.types";

class MockPaymentProvider implements PaymentProviderAdapter {
  async createPaymentIntent(input: PaymentIntent): Promise<PaymentIntentResult> {
    return {
      status: PaymentStatus.DRAFT,
      paymentLinkUrl: `https://example.com/mock-pay/${input.appointmentId}`,
      externalReference: `mock-payment-${input.appointmentId}`
    };
  }

  async handleWebhook(_payload: unknown) {
    return;
  }
}

export const paymentProviderRegistry: Record<PaymentProvider, PaymentProviderAdapter> = {
  MERCADO_PAGO: new MockPaymentProvider(),
  MOCK: new MockPaymentProvider()
};
