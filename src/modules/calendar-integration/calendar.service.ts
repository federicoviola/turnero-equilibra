import { AppointmentStatus, CalendarProvider, CalendarConnectionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { calendarProviderRegistry, mockCalendarProviderRegistry } from "./calendar.providers";
import type { CalendarSyncResult } from "@/modules/shared/types";

export async function syncAppointmentToCalendar(appointmentId: string): Promise<CalendarSyncResult> {
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      professional: {
        include: {
          calendarConnections: true
        }
      },
      patient: true,
      service: true
    }
  });

  if (!appointment) {
    return { success: false, message: "Appointment not found." };
  }

  const connection = appointment.professional.calendarConnections.find(
    (entry) => entry.provider === CalendarProvider.GOOGLE
  );

  if (!connection || connection.status !== CalendarConnectionStatus.CONNECTED) {
    return {
      success: false,
      connectionStatus: connection?.status ?? CalendarConnectionStatus.NOT_CONNECTED,
      message: "Google Calendar no está conectado para este profesional."
    };
  }

  const provider = calendarProviderRegistry.GOOGLE;
  const calendarEventInput = buildCalendarEventInput({
    appointmentId: appointment.id,
    professionalId: appointment.professionalId,
    status: appointment.status,
    serviceName: appointment.service.name,
    patientName: `${appointment.patient.firstName} ${appointment.patient.lastName}`,
    patientPhone: appointment.patient.phone,
    startsAt: appointment.startsAt,
    endsAt: appointment.endsAt
  });

  const response = appointment.externalCalendarEventId
    ? await provider.updateEvent(appointment.externalCalendarEventId, calendarEventInput)
    : await provider.createEvent(calendarEventInput);

  if (!appointment.externalCalendarEventId && "externalEventId" in response && response.externalEventId) {
    await prisma.appointment.update({
      where: { id: appointment.id },
      data: {
        externalCalendarEventId: response.externalEventId,
        calendarProvider: CalendarProvider.GOOGLE
      }
    });
  }

  const externalEventId =
    "externalEventId" in response && typeof response.externalEventId === "string"
      ? response.externalEventId
      : appointment.externalCalendarEventId ?? undefined;

  return {
    success: true,
    externalEventId
  };
}

function buildCalendarEventInput(args: {
  appointmentId: string;
  professionalId: string;
  status: AppointmentStatus;
  serviceName: string;
  patientName: string;
  patientPhone: string;
  startsAt: Date;
  endsAt: Date;
}) {
  const isPendingPayment = args.status === AppointmentStatus.PENDING_PAYMENT;
  const titlePrefix = isPendingPayment ? "Pendiente de pago - " : "";
  const descriptionLines = [
    `Estado del turno: ${translateAppointmentStatus(args.status)}`,
    `Paciente: ${args.patientName}`,
    `Telefono: ${args.patientPhone}`,
    "Turno originado en Equilibra."
  ];

  if (isPendingPayment) {
    descriptionLines.push("Este evento es provisorio y queda sujeto a la acreditacion del pago.");
  }

  return {
    appointmentId: args.appointmentId,
    professionalId: args.professionalId,
    title: `${titlePrefix}${args.serviceName} - ${args.patientName}`,
    description: descriptionLines.join("\n"),
    startsAt: args.startsAt,
    endsAt: args.endsAt,
    patientName: args.patientName,
    patientPhone: args.patientPhone
  };
}

function translateAppointmentStatus(status: AppointmentStatus) {
  switch (status) {
    case AppointmentStatus.PENDING:
      return "Pendiente";
    case AppointmentStatus.CONFIRMED:
      return "Confirmado";
    case AppointmentStatus.RESCHEDULED:
      return "Reprogramado";
    case AppointmentStatus.CANCELLED_BY_PATIENT:
      return "Cancelado por paciente";
    case AppointmentStatus.CANCELLED_BY_CLINIC:
      return "Cancelado por la clinica";
    case AppointmentStatus.COMPLETED:
      return "Completado";
    case AppointmentStatus.NO_SHOW:
      return "Ausente";
    case AppointmentStatus.PENDING_PAYMENT:
      return "Pendiente de pago";
    case AppointmentStatus.PAYMENT_SENT:
      return "Pago enviado";
    case AppointmentStatus.PAYMENT_EXPIRED:
      return "Pago vencido";
    case AppointmentStatus.PARTIALLY_PAID:
      return "Pago parcial";
    default:
      return status;
  }
}

export async function getCalendarBusyRangesOrMock(args: {
  professionalId: string;
  startsAt: Date;
  endsAt: Date;
}) {
  const connection = await prisma.calendarConnection.findUnique({
    where: {
      professionalId_provider: {
        professionalId: args.professionalId,
        provider: CalendarProvider.GOOGLE
      }
    }
  });

  if (!connection || connection.status !== CalendarConnectionStatus.CONNECTED) {
    return mockCalendarProviderRegistry.GOOGLE.getBusyRanges(args);
  }

  return calendarProviderRegistry.GOOGLE.getBusyRanges(args);
}

export async function cancelAppointmentInCalendar(appointmentId: string) {
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      professional: {
        include: {
          calendarConnections: true
        }
      }
    }
  });

  if (
    !appointment?.externalCalendarEventId ||
    appointment.calendarProvider !== CalendarProvider.GOOGLE
  ) {
    return { success: true, skipped: true };
  }

  const connection = appointment.professional.calendarConnections.find(
    (entry) => entry.provider === CalendarProvider.GOOGLE
  );

  if (!connection || connection.status !== CalendarConnectionStatus.CONNECTED) {
    return { success: false, skipped: true };
  }

  await calendarProviderRegistry.GOOGLE.cancelEvent(
    appointment.externalCalendarEventId,
    appointment.professionalId
  );

  await prisma.appointment.update({
    where: { id: appointment.id },
    data: {
      externalCalendarEventId: null
    }
  });

  return { success: true, skipped: false };
}
