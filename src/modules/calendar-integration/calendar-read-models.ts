import { CalendarConnectionStatus, CalendarProvider } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { listUpcomingGoogleCalendarEvents } from "./google-calendar.client";

export type ExternalAgendaItem = {
  id: string;
  professionalId: string;
  professionalName: string;
  startsAt: Date;
  endsAt: Date;
  title: string;
  source: "google_calendar";
};

export async function listUpcomingExternalAgendaItems(args?: {
  professionalIds?: string[];
  maxResultsPerProfessional?: number;
  timeMin?: Date;
  timeMax?: Date;
}) {
  const connections = await prisma.calendarConnection.findMany({
    where: {
      provider: CalendarProvider.GOOGLE,
      status: CalendarConnectionStatus.CONNECTED,
      professionalId: args?.professionalIds
        ? {
            in: args.professionalIds
          }
        : undefined
    },
    include: {
      professional: true
    }
  });

  const localAppointments = await prisma.appointment.findMany({
    where: {
      professionalId: args?.professionalIds
        ? {
            in: args.professionalIds
          }
        : undefined,
      startsAt: {
        gte: args?.timeMin ?? new Date(),
        lte: args?.timeMax
      },
      status: {
        notIn: ["CANCELLED_BY_PATIENT", "CANCELLED_BY_CLINIC"]
      },
      externalCalendarEventId: {
        not: null
      }
    },
    select: {
      professionalId: true,
      externalCalendarEventId: true
    }
  });

  const syncedExternalIds = new Set(
    localAppointments
      .map((appointment) =>
        appointment.externalCalendarEventId
          ? `${appointment.professionalId}:${appointment.externalCalendarEventId}`
          : null
      )
      .filter((value): value is string => Boolean(value))
  );

  const externalItems = await Promise.all(
    connections.map(async (connection) => {
      try {
        const events = await listUpcomingGoogleCalendarEvents({
          professionalId: connection.professionalId,
          timeMin: args?.timeMin,
          timeMax: args?.timeMax,
          maxResults: args?.maxResultsPerProfessional ?? 10
        });

        return events
          .filter((event) => !syncedExternalIds.has(`${connection.professionalId}:${event.id}`))
          .map<ExternalAgendaItem>((event) => ({
            id: event.id,
            professionalId: connection.professionalId,
            professionalName: connection.professional.displayName,
            startsAt: event.startsAt,
            endsAt: event.endsAt,
            title: event.summary,
            source: "google_calendar"
          }));
      } catch (error) {
        console.error(
          `[google-calendar] No se pudieron leer eventos externos para ${connection.professional.displayName} (${connection.externalAccountEmail ?? "sin calendario asignado"}).`,
          error
        );
        return [];
      }
    })
  );

  return externalItems.flat().sort((left, right) => left.startsAt.getTime() - right.startsAt.getTime());
}
