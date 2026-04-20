import { PaymentProvider, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { paymentProviderRegistry } from "./payments.providers";

export async function preparePaymentForAppointment(args: {
  appointmentId: string;
  amountInCents: number;
  currency: string;
  provider?: PaymentProvider;
  expiresAt?: Date;
}) {
  const provider = args.provider ?? PaymentProvider.MOCK;
  const adapter = paymentProviderRegistry[provider];
  const intent = await adapter.createPaymentIntent({
    provider,
    appointmentId: args.appointmentId,
    amountInCents: args.amountInCents,
    currency: args.currency,
    expiresAt: args.expiresAt
  });

  return prisma.payment.create({
    data: {
      appointmentId: args.appointmentId,
      provider,
      status: intent.status ?? PaymentStatus.DRAFT,
      amountInCents: args.amountInCents,
      currency: args.currency,
      paymentLinkUrl: intent.paymentLinkUrl,
      externalPaymentId: intent.externalReference,
      expiresAt: args.expiresAt
    }
  });
}
