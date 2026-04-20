import { AppointmentStatus, CalendarConnectionStatus, NotificationStatus, NotificationType, PaymentStatus } from "@prisma/client";

export type Id = string;

export type TimeSlot = {
  startsAt: Date;
  endsAt: Date;
  isAvailable: boolean;
  reason?: string;
};

export type BookingContext = {
  professionalId: Id;
  serviceId: Id;
  patientPhone: string;
  startsAt: Date;
};

export type BookingDecision = {
  accepted: boolean;
  appointmentStatus: AppointmentStatus;
  requiresPayment: boolean;
  paymentStatus?: PaymentStatus;
  reason?: string;
  policyIds: string[];
};

export type CalendarSyncResult = {
  success: boolean;
  externalEventId?: string;
  connectionStatus?: CalendarConnectionStatus;
  message?: string;
};

export type NotificationDispatchResult = {
  success: boolean;
  providerMessageId?: string;
  status: NotificationStatus;
  type: NotificationType;
  errorMessage?: string;
};
