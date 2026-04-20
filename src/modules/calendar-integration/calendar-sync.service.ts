import {
  AppointmentStatus,
  AuditActorType,
  CalendarConnectionStatus,
  CalendarProvider,
  NotificationRecipientType,
  NotificationType
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { createAuditLog } from "@/modules/audit-logs/audit-log.service";
import { sendAppointmentNotification } from "@/modules/whatsapp-notifications/whatsapp.service";
import {
  GoogleCalendarSyncTokenExpiredError,
  listGoogleCalendarEventsForSync
} from "./google-calendar.client";

export async function reconcileGoogleCalendarAppointments(args?: {
  professionalId?: string;
}) {
  const connections = await prisma.calendarConnection.findMany({
    where: {
      professionalId: args?.professionalId,
      provider: CalendarProvider.GOOGLE,
      status: CalendarConnectionStatus.CONNECTED
    },
    include: {
      professional: true
    }
  });

  const result = {
    checked: 0,
    cancelled: 0,
    rescheduled: 0,
    unchanged: 0,
    failed: 0,
    fullResyncs: 0
  };

  for (const connection of connections) {
    try {
      const syncResult = await syncConnectionChanges(connection.professionalId, connection.syncToken);
      result.checked += syncResult.checked;
      result.cancelled += syncResult.cancelled;
      result.rescheduled += syncResult.rescheduled;
      result.unchanged += syncResult.unchanged;
      if (syncResult.fullResync) {
        result.fullResyncs += 1;
      }
    } catch (error) {
      result.failed += 1;
      console.error(
        `[google-calendar] No se pudo reconciliar cambios del calendario de ${connection.professional.displayName}.`,
        error
      );
    }
  }

  return result;
}

async function syncConnectionChanges(professionalId: string, syncToken?: string | null): Promise<{
  checked: number;
  cancelled: number;
  rescheduled: number;
  unchanged: number;
  fullResync: boolean;
}> {
  try {
    return await syncConnectionChangesInternal(professionalId, syncToken, Boolean(syncToken));
  } catch (error) {
    if (error instanceof GoogleCalendarSyncTokenExpiredError) {
      await prisma.calendarConnection.update({
        where: {
          professionalId_provider: {
            professionalId,
            provider: CalendarProvider.GOOGLE
          }
        },
        data: {
          syncToken: null
        }
      });

      return syncConnectionChangesInternal(professionalId, null, true);
    }

    throw error;
  }
}

async function syncConnectionChangesInternal(
  professionalId: string,
  syncToken?: string | null,
  fullResync = false
) {
  let pageToken: string | null = null;
  let latestSyncToken: string | null = null;
  let checked = 0;
  let cancelled = 0;
  let rescheduled = 0;
  let unchanged = 0;

  do {
    const response = await listGoogleCalendarEventsForSync({
      professionalId,
      syncToken,
      pageToken: pageToken ?? undefined
    });

    pageToken = response.nextPageToken;
    latestSyncToken = response.nextSyncToken ?? latestSyncToken;

    const eventIds = response.items
      .map((item) => item.id)
      .filter((value): value is string => Boolean(value));

    if (eventIds.length === 0) {
      continue;
    }

    const appointments = await prisma.appointment.findMany({
      where: {
        professionalId,
        externalCalendarEventId: {
          in: eventIds
        }
      },
      include: {
        patient: true,
        professional: true,
        service: true
      }
    });

    const appointmentsByEventId = new Map(
      appointments
        .filter((appointment) => Boolean(appointment.externalCalendarEventId))
        .map((appointment) => [appointment.externalCalendarEventId as string, appointment])
    );

    for (const item of response.items) {
      if (!item.id) {
        continue;
      }

      const appointment = appointmentsByEventId.get(item.id);
      if (!appointment) {
        continue;
      }

      checked += 1;

      if (item.status === "cancelled") {
        const didCancel = await markAppointmentCancelledFromGoogle(appointment);
        if (didCancel) {
          cancelled += 1;
        } else {
          unchanged += 1;
        }
        continue;
      }

      const startsAt = new Date(item.start?.dateTime ?? item.start?.date ?? "");
      const endsAt = new Date(
        item.end?.dateTime ?? item.end?.date ?? item.start?.dateTime ?? item.start?.date ?? ""
      );

      if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
        unchanged += 1;
        continue;
      }

      const didReschedule = await updateAppointmentScheduleFromGoogle(appointment, startsAt, endsAt);
      if (didReschedule) {
        rescheduled += 1;
      } else {
        unchanged += 1;
      }
    }
  } while (pageToken);

  if (latestSyncToken) {
    await prisma.calendarConnection.update({
      where: {
        professionalId_provider: {
          professionalId,
          provider: CalendarProvider.GOOGLE
        }
      },
      data: {
        syncToken: latestSyncToken
      }
    });
  }

  return {
    checked,
    cancelled,
    rescheduled,
    unchanged,
    fullResync
  };
}

async function markAppointmentCancelledFromGoogle(appointment: {
  id: string;
  status: AppointmentStatus;
  externalCalendarEventId: string | null;
  patient: { whatsappPhone: string };
  professional: { displayName: string; whatsappPhone: string };
  service: { name: string };
}) {
  if (
    appointment.status === AppointmentStatus.CANCELLED_BY_PATIENT ||
    appointment.status === AppointmentStatus.CANCELLED_BY_CLINIC
  ) {
    return false;
  }

  await prisma.appointment.update({
    where: { id: appointment.id },
    data: {
      status: AppointmentStatus.CANCELLED_BY_CLINIC,
      cancelledAt: new Date(),
      externalCalendarEventId: null
    }
  });

  await createAuditLog({
    appointmentId: appointment.id,
    actorType: AuditActorType.SYSTEM,
    action: "appointment.synced_from_google.cancelled",
    entityType: "Appointment",
    entityId: appointment.id,
    changes: {
      status: AppointmentStatus.CANCELLED_BY_CLINIC
    },
    metadata: {
      source: "google_calendar",
      previousExternalEventId: appointment.externalCalendarEventId
    }
  });

  await Promise.allSettled([
    sendAppointmentNotification({
      appointmentId: appointment.id,
      recipientType: NotificationRecipientType.PATIENT,
      recipientAddress: appointment.patient.whatsappPhone,
      type: NotificationType.APPOINTMENT_CANCELLATION,
      variables: {
        professionalName: appointment.professional.displayName,
        serviceName: appointment.service.name
      }
    }),
    sendAppointmentNotification({
      appointmentId: appointment.id,
      recipientType: NotificationRecipientType.PROFESSIONAL,
      recipientAddress: appointment.professional.whatsappPhone,
      type: NotificationType.APPOINTMENT_CANCELLATION,
      variables: {
        professionalName: appointment.professional.displayName,
        serviceName: appointment.service.name
      }
    })
  ]);

  return true;
}

async function updateAppointmentScheduleFromGoogle(
  appointment: {
    id: string;
    status: AppointmentStatus;
    startsAt: Date;
    endsAt: Date;
    patient: { whatsappPhone: string };
    professional: { displayName: string; whatsappPhone: string };
    service: { name: string };
  },
  startsAt: Date,
  endsAt: Date
) {
  const hasScheduleChanges =
    appointment.startsAt.getTime() !== startsAt.getTime() ||
    appointment.endsAt.getTime() !== endsAt.getTime();

  if (!hasScheduleChanges) {
    return false;
  }

  const nextStatus =
    appointment.status === AppointmentStatus.CONFIRMED
      ? AppointmentStatus.RESCHEDULED
      : appointment.status;

  await prisma.appointment.update({
    where: { id: appointment.id },
    data: {
      startsAt,
      endsAt,
      status: nextStatus,
      cancelledAt: null
    }
  });

  await createAuditLog({
    appointmentId: appointment.id,
    actorType: AuditActorType.SYSTEM,
    action: "appointment.synced_from_google.rescheduled",
    entityType: "Appointment",
    entityId: appointment.id,
    changes: {
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      status: nextStatus
    },
    metadata: {
      source: "google_calendar",
      previousStartsAt: appointment.startsAt.toISOString(),
      previousEndsAt: appointment.endsAt.toISOString()
    }
  });

  await Promise.allSettled([
    sendAppointmentNotification({
      appointmentId: appointment.id,
      recipientType: NotificationRecipientType.PATIENT,
      recipientAddress: appointment.patient.whatsappPhone,
      type: NotificationType.APPOINTMENT_RESCHEDULE,
      variables: {
        professionalName: appointment.professional.displayName,
        serviceName: appointment.service.name,
        startsAt: startsAt.toLocaleString("es-AR", {
          dateStyle: "medium",
          timeStyle: "short"
        })
      }
    }),
    sendAppointmentNotification({
      appointmentId: appointment.id,
      recipientType: NotificationRecipientType.PROFESSIONAL,
      recipientAddress: appointment.professional.whatsappPhone,
      type: NotificationType.APPOINTMENT_RESCHEDULE,
      variables: {
        professionalName: appointment.professional.displayName,
        serviceName: appointment.service.name,
        startsAt: startsAt.toLocaleString("es-AR", {
          dateStyle: "medium",
          timeStyle: "short"
        })
      }
    })
  ]);

  return true;
}
