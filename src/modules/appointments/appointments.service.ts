import { addMinutes, formatISO, parse } from "date-fns";
import { AppointmentStatus, AuditActorType, NotificationRecipientType, NotificationType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { evaluateBookingPolicies } from "@/modules/booking-policies/booking-policies.service";
import {
  cancelAppointmentInCalendar,
  syncAppointmentToCalendar
} from "@/modules/calendar-integration/calendar.service";
import { upsertPatient } from "@/modules/patients/patients.service";
import { preparePaymentForAppointment } from "@/modules/payments/payments.service";
import { createAuditLog } from "@/modules/audit-logs/audit-log.service";
import { scheduleReminderJob } from "@/modules/jobs/jobs.service";
import { sendAppointmentNotification } from "@/modules/whatsapp-notifications/whatsapp.service";
import { getAvailableTimeSlots } from "@/modules/availability/availability.service";
import type { BookingRequestInput } from "./appointments.schemas";

function buildConfirmationCode() {
  return `EQ-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

export async function createAppointmentFromPublicBooking(input: BookingRequestInput) {
  const serviceLink = await prisma.professionalService.findFirst({
    where: {
      professionalId: input.professionalId,
      serviceId: input.serviceId,
      isActive: true
    },
    include: {
      professional: true,
      service: true
    }
  });

  if (!serviceLink) {
    throw new Error("El servicio seleccionado no está disponible para este profesional.");
  }

  const startsAt = parse(`${input.date} ${input.time}`, "yyyy-MM-dd HH:mm", new Date());
  const availableSlots = await getAvailableTimeSlots({
    professionalId: input.professionalId,
    serviceId: input.serviceId,
    date: startsAt
  });

  const matchingSlot = availableSlots.find(
    (slot) => formatISO(slot.startsAt, { representation: "time" }).slice(0, 5) === input.time && slot.isAvailable
  );

  if (!matchingSlot) {
    throw new Error("El horario seleccionado ya no está disponible.");
  }

  const decision = await evaluateBookingPolicies({
    professionalId: input.professionalId,
    serviceId: input.serviceId,
    patientPhone: input.patient.phone,
    startsAt
  });

  if (!decision.accepted) {
    throw new Error(decision.reason ?? "La reserva fue rechazada por políticas de atención.");
  }

  const patient = await upsertPatient({
    ...input.patient,
    email: input.patient.email || undefined
  });

  const appointment = await prisma.appointment.create({
    data: {
      professionalId: input.professionalId,
      patientId: patient.id,
      serviceId: input.serviceId,
      status: decision.appointmentStatus,
      startsAt,
      endsAt: addMinutes(startsAt, serviceLink.service.durationMinutes),
      patientNotes: input.notes,
      confirmationCode: buildConfirmationCode(),
      policySnapshot: {
        policyIds: decision.policyIds,
        requiresPayment: decision.requiresPayment
      }
    },
    include: {
      patient: true,
      professional: true,
      service: true
    }
  });

  await createAuditLog({
    appointmentId: appointment.id,
    actorType: AuditActorType.PATIENT,
    action: "appointment.created",
    entityType: "Appointment",
    entityId: appointment.id,
    changes: {
      status: appointment.status
    }
  });

  if (decision.requiresPayment && serviceLink.service.priceInCents) {
    await preparePaymentForAppointment({
      appointmentId: appointment.id,
      amountInCents: Math.floor((serviceLink.service.priceInCents * 50) / 100),
      currency: serviceLink.service.currency
    });
  }

  if (
    decision.appointmentStatus === AppointmentStatus.CONFIRMED ||
    decision.appointmentStatus === AppointmentStatus.PENDING_PAYMENT
  ) {
    await syncAppointmentToCalendar(appointment.id);
  }

  const messageVariables = {
    professionalName: appointment.professional.displayName,
    patientName: `${appointment.patient.firstName} ${appointment.patient.lastName}`,
    serviceName: appointment.service.name,
    startsAt: startsAt.toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" })
  };

  await Promise.all([
    sendAppointmentNotification({
      appointmentId: appointment.id,
      recipientType: NotificationRecipientType.PATIENT,
      recipientAddress: appointment.patient.whatsappPhone,
      type: NotificationType.APPOINTMENT_CONFIRMATION,
      variables: messageVariables
    }),
    sendAppointmentNotification({
      appointmentId: appointment.id,
      recipientType: NotificationRecipientType.PROFESSIONAL,
      recipientAddress: appointment.professional.whatsappPhone,
      type: NotificationType.APPOINTMENT_CONFIRMATION,
      variables: messageVariables
    })
  ]);

  await Promise.all([
    scheduleReminderJob({
      appointmentId: appointment.id,
      reminderType: "24h",
      runAt: addMinutes(startsAt, -24 * 60)
    }).catch(() => undefined),
    scheduleReminderJob({
      appointmentId: appointment.id,
      reminderType: "same_day",
      runAt: addMinutes(startsAt, -3 * 60)
    }).catch(() => undefined)
  ]);

  return appointment;
}

export async function rescheduleAppointment(args: {
  appointmentId: string;
  startsAt: Date;
}) {
  const appointment = await prisma.appointment.findUniqueOrThrow({
    where: { id: args.appointmentId },
    include: {
      service: true,
      patient: true,
      professional: true
    }
  });

  const updated = await prisma.appointment.update({
    where: { id: args.appointmentId },
    data: {
      status: AppointmentStatus.RESCHEDULED,
      startsAt: args.startsAt,
      endsAt: addMinutes(args.startsAt, appointment.service.durationMinutes)
    }
  });

  await createAuditLog({
    appointmentId: updated.id,
    actorType: AuditActorType.USER,
    action: "appointment.rescheduled",
    entityType: "Appointment",
    entityId: updated.id,
    changes: {
      startsAt: args.startsAt
    }
  });

  await sendAppointmentNotification({
    appointmentId: updated.id,
    recipientType: NotificationRecipientType.PATIENT,
    recipientAddress: appointment.patient.whatsappPhone,
    type: NotificationType.APPOINTMENT_RESCHEDULE,
    variables: {
      professionalName: appointment.professional.displayName,
      serviceName: appointment.service.name,
      startsAt: args.startsAt.toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" })
    }
  });

  await sendAppointmentNotification({
    appointmentId: updated.id,
    recipientType: NotificationRecipientType.PROFESSIONAL,
    recipientAddress: appointment.professional.whatsappPhone,
    type: NotificationType.APPOINTMENT_RESCHEDULE,
    variables: {
      professionalName: appointment.professional.displayName,
      serviceName: appointment.service.name,
      startsAt: args.startsAt.toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" })
    }
  });

  await syncAppointmentToCalendar(updated.id).catch(() => undefined);

  return updated;
}

export async function deleteAppointment(appointmentId: string) {
  const appointment = await prisma.appointment.findUniqueOrThrow({
    where: { id: appointmentId },
    include: {
      patient: true,
      professional: true,
      service: true
    }
  });

  await createAuditLog({
    appointmentId: appointment.id,
    actorType: AuditActorType.USER,
    action: "appointment.deleted",
    entityType: "Appointment",
    entityId: appointment.id,
    changes: {
      status: appointment.status,
      startsAt: appointment.startsAt.toISOString()
    }
  });

  await cancelAppointmentInCalendar(appointment.id).catch(() => undefined);

  await prisma.appointment.delete({
    where: { id: appointmentId }
  });

  return {
    id: appointment.id
  };
}

export async function cancelAppointment(args: {
  appointmentId: string;
  cancelledBy: "patient" | "clinic";
}) {
  const appointment = await prisma.appointment.findUniqueOrThrow({
    where: { id: args.appointmentId },
    include: {
      patient: true,
      professional: true,
      service: true
    }
  });

  const nextStatus =
    args.cancelledBy === "patient"
      ? AppointmentStatus.CANCELLED_BY_PATIENT
      : AppointmentStatus.CANCELLED_BY_CLINIC;

  const updated = await prisma.appointment.update({
    where: { id: args.appointmentId },
    data: {
      status: nextStatus,
      cancelledAt: new Date()
    }
  });

  await createAuditLog({
    appointmentId: updated.id,
    actorType: args.cancelledBy === "patient" ? AuditActorType.PATIENT : AuditActorType.USER,
    action: "appointment.cancelled",
    entityType: "Appointment",
    entityId: updated.id,
    changes: {
      status: nextStatus
    }
  });

  await sendAppointmentNotification({
    appointmentId: updated.id,
    recipientType: NotificationRecipientType.PATIENT,
    recipientAddress: appointment.patient.whatsappPhone,
    type: NotificationType.APPOINTMENT_CANCELLATION,
    variables: {
      professionalName: appointment.professional.displayName,
      serviceName: appointment.service.name
    }
  });

  await sendAppointmentNotification({
    appointmentId: updated.id,
    recipientType: NotificationRecipientType.PROFESSIONAL,
    recipientAddress: appointment.professional.whatsappPhone,
    type: NotificationType.APPOINTMENT_CANCELLATION,
    variables: {
      professionalName: appointment.professional.displayName,
      serviceName: appointment.service.name
    }
  });

  await cancelAppointmentInCalendar(updated.id).catch(() => undefined);

  return updated;
}
