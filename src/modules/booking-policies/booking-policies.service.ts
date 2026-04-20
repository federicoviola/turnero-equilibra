import { AppointmentStatus, PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { BookingContext, BookingDecision } from "@/modules/shared/types";

type PolicyRecord = Prisma.BookingPolicyGetPayload<object>;
type PaymentPolicyRecord = Prisma.PaymentPolicyGetPayload<object>;

function appliesToScope(
  policy: { professionalId: string | null; serviceId: string | null; appliesToAll?: boolean },
  context: BookingContext
) {
  if (policy.appliesToAll) {
    return true;
  }

  const professionalMatch = !policy.professionalId || policy.professionalId === context.professionalId;
  const serviceMatch = !policy.serviceId || policy.serviceId === context.serviceId;

  return professionalMatch && serviceMatch;
}

export async function evaluateBookingPolicies(context: BookingContext): Promise<BookingDecision> {
  const [bookingPolicies, paymentPolicies] = await Promise.all([
    prisma.bookingPolicy.findMany({
      where: { isActive: true }
    }),
    prisma.paymentPolicy.findMany({
      where: { isActive: true }
    })
  ]);

  const matchedBookingPolicies = bookingPolicies.filter((policy) => appliesToScope(policy, context));
  const matchedPaymentPolicies = paymentPolicies.filter((policy) => appliesToScope(policy, context));

  const minimumNoticeHours = Math.max(0, ...matchedBookingPolicies.map((policy) => policy.minimumNoticeHours));
  const startsTooSoon = context.startsAt.getTime() < Date.now() + minimumNoticeHours * 60 * 60 * 1000;

  if (startsTooSoon) {
    return {
      accepted: false,
      appointmentStatus: AppointmentStatus.PENDING,
      requiresPayment: false,
      reason: `Este turno requiere al menos ${minimumNoticeHours} horas de anticipación.`,
      policyIds: [...matchedBookingPolicies, ...matchedPaymentPolicies].map((policy) => policy.id)
    };
  }

  const paymentPolicy = selectWinningPaymentPolicy(matchedPaymentPolicies);

  if (paymentPolicy && paymentPolicy.advancePercentage > 0) {
    return {
      accepted: true,
      appointmentStatus: AppointmentStatus.PENDING_PAYMENT,
      requiresPayment: true,
      paymentStatus: PaymentStatus.DRAFT,
      policyIds: [...matchedBookingPolicies, paymentPolicy].map((policy) => policy.id)
    };
  }

  return {
    accepted: true,
    appointmentStatus: AppointmentStatus.CONFIRMED,
    requiresPayment: false,
    policyIds: matchedBookingPolicies.map((policy) => policy.id)
  };
}

function selectWinningPaymentPolicy(policies: PaymentPolicyRecord[]) {
  return policies.sort((left, right) => {
    const leftSpecificity = Number(Boolean(left.professionalId)) + Number(Boolean(left.serviceId));
    const rightSpecificity = Number(Boolean(right.professionalId)) + Number(Boolean(right.serviceId));

    return rightSpecificity - leftSpecificity;
  })[0];
}

export function serializePolicySnapshot(bookingPolicies: PolicyRecord[], paymentPolicies: PaymentPolicyRecord[]) {
  return {
    bookingPolicies: bookingPolicies.map((policy) => ({
      id: policy.id,
      name: policy.name,
      config: policy.config
    })),
    paymentPolicies: paymentPolicies.map((policy) => ({
      id: policy.id,
      name: policy.name,
      advancePercentage: policy.advancePercentage,
      config: policy.config
    }))
  };
}
